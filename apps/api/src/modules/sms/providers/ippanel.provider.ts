import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IPPANEL_ENDPOINTS, SMS_LIMITS } from '../constants/sms.constants.js';
import { SmsProviderException } from '../exceptions/sms-provider.exception.js';
import type { ISmsProvider } from './sms-provider.interface.js';
import type { IppanelPatternRequest } from '../types/ippanel.types.js';
import type { SendPatternSmsInput, SendPatternSmsResult, SmsProviderSender, SmsProviderPattern, SmsProviderPatternVariable } from '../types/sms-provider.types.js';

@Injectable()
export class IppanelProvider implements ISmsProvider {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly enabled: boolean;
  constructor(config: ConfigService) {
    this.baseUrl = config.getOrThrow<string>('sms.ippanel.baseUrl');
    this.apiKey = config.getOrThrow<string>('sms.ippanel.apiKey');
    this.timeoutMs = config.getOrThrow<number>('sms.timeoutMs');
    this.enabled = config.getOrThrow<boolean>('sms.enabled');
  }
  private isRecord(value: unknown): value is Record<string, unknown> { return typeof value === 'object' && value !== null && !Array.isArray(value); }
  private readString(value: unknown): string | undefined { return typeof value === 'string' && value.trim() ? value : undefined; }
  private invalidResponse(): never { throw new SmsProviderException('SMS_INVALID_RESPONSE', 'Unexpected IPPanel response'); }
  private async request(endpoint: string, method: 'GET' | 'POST' = 'GET', body?: object): Promise<unknown> {
    if (!this.enabled) throw new SmsProviderException('SMS_DISABLED', 'IPPanel is disabled');
    if (!this.apiKey.trim()) throw new SmsProviderException('SMS_API_KEY_MISSING', 'IPPanel API key is missing');
    if (this.baseUrl !== 'https://edge.ippanel.com/v1') throw new SmsProviderException('SMS_INVALID_ENDPOINT', 'Invalid IPPanel base URL');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        method, headers: { Authorization: this.apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: controller.signal, redirect: 'error',
      });
      if (!response.ok) throw new SmsProviderException('SMS_HTTP_ERROR', `IPPanel returned HTTP ${response.status}`, response.status);
      try { const result: unknown = await response.json(); return result; }
      catch (error) { if (controller.signal.aborted) throw error; return this.invalidResponse(); }
    } catch (error) {
      if (error instanceof SmsProviderException) throw error;
      if (controller.signal.aborted) throw new SmsProviderException('SMS_TIMEOUT', 'IPPanel request timed out');
      throw new SmsProviderException('SMS_NETWORK_ERROR', 'IPPanel request failed');
    } finally { clearTimeout(timeout); }
  }
  private validateResponse(raw: unknown): Record<string, unknown> {
    if (!this.isRecord(raw) || !this.isRecord(raw.meta)) return this.invalidResponse();
    if (raw.meta.status === false) throw new SmsProviderException('SMS_PROVIDER_REJECTED', 'IPPanel rejected request');
    if (raw.meta.status !== true) return this.invalidResponse();
    return raw;
  }
  async sendPattern(input: SendPatternSmsInput): Promise<SendPatternSmsResult> {
    if (!/^\+989\d{9}$/.test(input.recipient) || !input.sender.trim() || !input.patternCode.trim()) return { status: 'FAILED', errorCode: 'SMS_INVALID_INPUT' };
    const body: IppanelPatternRequest = { sending_type: 'pattern', from_number: input.sender, code: input.patternCode, recipients: [input.recipient], params: input.params };
    try {
      const response = this.validateResponse(await this.request(IPPANEL_ENDPOINTS.SEND, 'POST', body));
      if (!this.isRecord(response.data)) return this.invalidResponse();
      const ids = response.data.message_outbox_ids;
      if (!Array.isArray(ids) || ids.length !== 1) return { status: 'UNKNOWN', errorCode: 'SMS_MESSAGE_ID_MISSING' };
      const id: unknown = ids[0];
      if (typeof id === 'number' && Number.isSafeInteger(id) && id > 0) return { status: 'ACCEPTED', providerMessageId: String(id) };
      if (typeof id === 'string' && /^[1-9][0-9]{0,149}$/.test(id)) return { status: 'ACCEPTED', providerMessageId: id };
      return { status: 'UNKNOWN', errorCode: 'SMS_INVALID_MESSAGE_ID' };
    } catch (error) {
      if (error instanceof SmsProviderException) return { status: ['SMS_DISABLED', 'SMS_API_KEY_MISSING', 'SMS_INVALID_ENDPOINT', 'SMS_PROVIDER_REJECTED'].includes(error.errorCode) ? 'FAILED' : 'UNKNOWN', errorCode: error.errorCode };
      return { status: 'UNKNOWN', errorCode: 'SMS_UNEXPECTED_ERROR' };
    }
  }
  private readCollection(data: unknown, name: string): unknown[] {
    if (Array.isArray(data)) return data;
    if (this.isRecord(data)) { const collection = data[name]; if (Array.isArray(collection)) return collection; if (Array.isArray(data.data)) return data.data; }
    return this.invalidResponse();
  }
  private async getAllPages(endpoint: string, name: string): Promise<unknown[]> {
    const result: unknown[] = [];
    const pageSize = SMS_LIMITS.PATTERNS_PER_PAGE;
    for (let page = 1; page <= 100; page++) {
      const query = new URLSearchParams({ page: String(page), per_page: String(pageSize) });
      const response = this.validateResponse(await this.request(`${endpoint}?${query}`));
      const items = this.readCollection(response.data, name);
      result.push(...items);
      const candidates = [response.meta, response.data, this.isRecord(response.data) ? response.data.pagination : undefined, this.isRecord(response.meta) ? response.meta.pagination : undefined];
      let last: number | undefined;
      for (const c of candidates) { if (this.isRecord(c) && typeof c.last_page === 'number' && Number.isSafeInteger(c.last_page) && c.last_page >= 1) { last = c.last_page; break; } }
      if (last !== undefined ? page >= last : items.length < pageSize) return result;
    }
    throw new SmsProviderException('SMS_PAGINATION_LIMIT', 'IPPanel pagination limit exceeded');
  }
  async getSenders(): Promise<SmsProviderSender[]> {
    return (await this.getAllPages(IPPANEL_ENDPOINTS.NUMBERS, 'numbers')).map(item => {
      if (!this.isRecord(item)) return this.invalidResponse();
      const phoneNumber = this.readString(item.number) ?? this.readString(item.phone_number) ?? this.readString(item.from_number);
      if (!phoneNumber || phoneNumber.length > 32) return this.invalidResponse();
      const title = this.readString(item.title) ?? this.readString(item.description);
      // IPPanel's documented number list contains assigned numbers without an
      // availability flag. Treat listed numbers as available unless the API
      // explicitly marks one unavailable.
      const explicitlyUnavailable = item.is_active === false || item.is_active === 0 || item.is_available === false;
      return { phoneNumber, ...(title && title.length <= 150 ? { title } : {}), isAvailable: !explicitlyUnavailable };
    });
  }
  private mapPatternStatus(value: unknown): SmsProviderPattern['status'] {
    if (typeof value !== 'string') return 'UNKNOWN';
    switch (value.trim().toLowerCase()) {
      case 'active': case 'approved': case 'accepted': case 'verified': case 'تایید شده': case 'تأیید شده': return 'APPROVED';
      case 'inactive': case 'rejected': case 'declined': case 'رد شده': return 'REJECTED';
      case 'pending': case 'waiting': case 'در انتظار تایید': case 'در انتظار تأیید': return 'PENDING';
      default: return 'UNKNOWN';
    }
  }
  private mapVariable(item: unknown): SmsProviderPatternVariable {
    if (!this.isRecord(item)) return this.invalidResponse();
    const name = this.readString(item.name);
    if (!name || name.length > 100 || ['__proto__', 'constructor', 'prototype'].includes(name)) return this.invalidResponse();
    const dataType = this.readString(item.type);
    const len = item.len;
    return { name, ...(dataType && dataType.length <= 50 ? { dataType } : {}), ...(typeof len === 'number' && Number.isInteger(len) && len > 0 && len <= 2147483647 ? { maxLength: len } : {}), isRequired: true };
  }
  private mapPattern(item: unknown): SmsProviderPattern {
    if (!this.isRecord(item)) return this.invalidResponse();
    const patternCode = this.readString(item.pattern_code), content = this.readString(item.pattern_message), title = this.readString(item.title), providerStatus = this.readString(item.pattern_status);
    if (!patternCode || patternCode.length > 100 || !content || !Array.isArray(item.variable)) return this.invalidResponse();
    const variables = item.variable.map((v: unknown) => this.mapVariable(v));
    if (new Set(variables.map(v => v.name)).size !== variables.length) return this.invalidResponse();
    return { patternCode, content, ...(title && title.length <= 150 ? { title } : {}), status: this.mapPatternStatus(providerStatus), ...(providerStatus && providerStatus.length <= 100 ? { providerStatus } : {}), variables };
  }
  async getPatterns(): Promise<SmsProviderPattern[]> { return (await this.getAllPages(IPPANEL_ENDPOINTS.PATTERNS, 'patterns')).map(item => this.mapPattern(item)); }
  async getPattern(code: string): Promise<SmsProviderPattern> {
    if (!code.trim() || code.length > 100 || code === '.' || code === '..') throw new SmsProviderException('SMS_INVALID_PATTERN_CODE', 'Invalid pattern code');
    const response = this.validateResponse(await this.request(`${IPPANEL_ENDPOINTS.PATTERNS}/${encodeURIComponent(code)}`));
    const data = this.isRecord(response.data) && this.isRecord(response.data.pattern) ? response.data.pattern : response.data;
    const pattern = this.mapPattern(data);
    if (pattern.patternCode !== code) return this.invalidResponse();
    return pattern;
  }
}
