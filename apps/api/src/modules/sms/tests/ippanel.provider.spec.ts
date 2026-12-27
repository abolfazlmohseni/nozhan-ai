import { describe, it, expect, vi, afterEach } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { IppanelProvider } from '../providers/ippanel.provider.js';
const input = { recipient: '+989120000000', sender: '+983000505', patternCode: 'example', params: { code: '123456' } };
const provider = (enabled: boolean) => new IppanelProvider(new ConfigService({ sms: { enabled, timeoutMs: 1000, ippanel: { baseUrl: 'https://edge.ippanel.com/v1', apiKey: 'test-key' } } }));
afterEach(() => vi.unstubAllGlobals());
describe('IPPanel adapter (mock HTTP)', () => {
  it('never sends when disabled', async () => { const fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock); expect((await provider(false).sendPattern(input)).status).toBe('FAILED'); expect(fetchMock).not.toHaveBeenCalled(); });
  it('maps accepted response', async () => { vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ meta: { status: true }, data: { message_outbox_ids: [123] } })))); expect(await provider(true).sendPattern(input)).toEqual({ status: 'ACCEPTED', providerMessageId: '123' }); });
  it('maps documented active patterns to approved', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      meta: { status: true, current_page: 1, last_page: 1 },
      data: [{ pattern_code: 'login', pattern_message: 'Code %code%', pattern_status: 'active', variable: [{ name: 'code', type: 'integer', len: 8 }] }],
    }))));
    await expect(provider(true).getPatterns()).resolves.toMatchObject([{ patternCode: 'login', status: 'APPROVED' }]);
  });
  it('treats listed sender numbers as available when IPPanel omits availability flags', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      meta: { status: true, current_page: 1, last_page: 1 },
      data: [{ number: '+983000505', alias: 'Main sender', gets: 0, is_66_char: 0 }],
    }))));
    await expect(provider(true).getSenders()).resolves.toMatchObject([{ phoneNumber: '+983000505', isAvailable: true }]);
  });
  it('treats network failure as unknown', async () => { vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network'))); expect((await provider(true).sendPattern(input)).status).toBe('UNKNOWN'); });
});
