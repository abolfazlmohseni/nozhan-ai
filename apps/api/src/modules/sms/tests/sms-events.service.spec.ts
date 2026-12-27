import { describe, it, expect } from 'vitest';
import { buildParams, validateMapping } from '../utils/sms-params.util.js';
const variables = [{ name: 'pin', isRequired: true, dataType: 'number', maxLength: 6 }];
describe('SMS event mapping', () => {
  it('maps the OTP without dropping leading zeros', () => { expect(buildParams('AUTH_LOGIN', { pin: 'code' }, variables, { code: '012345' }).pin).toBe('012345'); });
  it('rejects unknown sources', () => { expect(() => validateMapping('AUTH_LOGIN', { pin: 'password' }, variables)).toThrow(); });
  it('rejects missing required mappings', () => { expect(() => validateMapping('AUTH_LOGIN', {}, variables)).toThrow(); });
  it('rejects invalid numeric values', () => { expect(() => buildParams('AUTH_LOGIN', { pin: 'code' }, variables, { code: 'abc' })).toThrow(); });
});
