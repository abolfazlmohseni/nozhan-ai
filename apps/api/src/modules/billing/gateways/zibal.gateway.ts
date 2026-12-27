import { BadGatewayException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

type ZibalResponse = { result?: number; message?: string; trackId?: number; amount?: number; refNumber?: number; paidAt?: string; orderId?: string };

@Injectable()
export class ZibalGateway {
  private readonly requestUrl = 'https://gateway.zibal.ir/v1/request';
  private readonly verifyUrl = 'https://gateway.zibal.ir/v1/verify';
  private readonly startUrl = 'https://gateway.zibal.ir/start/';
  private readonly timeoutMs: number;

  constructor(private readonly config: ConfigService) { this.timeoutMs = this.config.get<number>('ZIBAL_TIMEOUT_MS') ?? 10_000; }

  getPublicSettings() {
    const merchant = this.config.get<string>('ZIBAL_MERCHANT')?.trim() ?? '';
    return { provider: 'ZIBAL', configured: Boolean(merchant && this.config.get<string>('ZIBAL_CALLBACK_URL')), testMode: merchant === 'zibal' };
  }

  async requestPayment(input: { amountRial: number; orderId: string; description: string; mobile?: string }) {
    if (!Number.isSafeInteger(input.amountRial) || input.amountRial < 1000) throw new ServiceUnavailableException('PAYMENT_AMOUNT_INVALID');
    const merchant = this.config.get<string>('ZIBAL_MERCHANT')?.trim();
    const callbackUrl = this.config.get<string>('ZIBAL_CALLBACK_URL')?.trim();
    if (!merchant || !callbackUrl) throw new ServiceUnavailableException('ZIBAL_NOT_CONFIGURED');
    const data = await this.post(this.requestUrl, { merchant, amount: input.amountRial, callbackUrl, orderId: input.orderId, description: input.description, ...(input.mobile ? { mobile: input.mobile } : {}) });
    if (data.result !== 100 || !Number.isSafeInteger(data.trackId)) throw new BadGatewayException({ code: 'ZIBAL_REQUEST_FAILED', result: data.result, message: data.message });
    return { trackId: data.trackId!, paymentUrl: `${this.startUrl}${data.trackId}` };
  }

  async verifyPayment(trackId: number, expectedAmountRial: number) {
    if (!Number.isSafeInteger(trackId) || trackId <= 0) throw new ServiceUnavailableException('ZIBAL_TRACK_ID_INVALID');
    if (!Number.isSafeInteger(expectedAmountRial) || expectedAmountRial < 1000) throw new ServiceUnavailableException('PAYMENT_AMOUNT_INVALID');
    const merchant = this.config.get<string>('ZIBAL_MERCHANT')?.trim();
    if (!merchant) throw new ServiceUnavailableException('ZIBAL_NOT_CONFIGURED');
    const data = await this.post(this.verifyUrl, { merchant, trackId });
    if (data.result === 100) {
      if (data.amount !== expectedAmountRial) throw new BadGatewayException('ZIBAL_AMOUNT_MISMATCH');
      return { verified: true, trackId, amountRial: data.amount, refNumber: data.refNumber, paidAt: data.paidAt, orderId: data.orderId };
    }
    if (data.result === 201) return { verified: true, alreadyVerified: true, trackId };
    return { verified: false, trackId, result: data.result, message: data.message };
  }

  private async post(url: string, body: Record<string, unknown>): Promise<ZibalResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: controller.signal });
      if (!response.ok) throw new BadGatewayException('ZIBAL_HTTP_ERROR');
      const json: unknown = await response.json();
      if (!json || typeof json !== 'object' || Array.isArray(json)) throw new BadGatewayException('ZIBAL_INVALID_RESPONSE');
      return json as ZibalResponse;
    } catch (error) {
      if (error instanceof BadGatewayException) throw error;
      throw new BadGatewayException('ZIBAL_UNAVAILABLE');
    } finally { clearTimeout(timer); }
  }
}
