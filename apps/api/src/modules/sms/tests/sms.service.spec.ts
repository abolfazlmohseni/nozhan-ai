import { describe, it, expect } from 'vitest';
import { normalizeIranMobile, maskPhone } from '../utils/phone-number.util.js';
describe('SMS recipient utilities', () => {
  it('normalizes domestic numbers', () => { expect(normalizeIranMobile('09120000000')).toBe('+989120000000'); });
  it('masks recipient data', () => { expect(maskPhone('09120000000')).toBe('+989******000'); });
  it('rejects invalid numbers', () => { expect(() => normalizeIranMobile('123')).toThrow(); });
});
