import { BadRequestException } from '@nestjs/common';

export function toJsonAmount(value: bigint | number | null | undefined): number | string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'bigint') {
    const num = Number(value);
    return Number.isSafeInteger(num) ? num : value.toString();
  }
  return value;
}

export function toBigIntAmount(value: bigint | number | string | null | undefined): bigint | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) throw new BadRequestException('INVALID_MONETARY_AMOUNT');
    return BigInt(value);
  }
  if (/^\d+$/.test(value)) return BigInt(value);
  throw new BadRequestException('INVALID_MONETARY_AMOUNT');
}

export function toSafeRialNumber(value: bigint | number): number {
  const num = typeof value === 'bigint' ? Number(value) : value;
  if (!Number.isSafeInteger(num) || num < 1000) {
    throw new BadRequestException('PAYMENT_AMOUNT_OUT_OF_RANGE');
  }
  return num;
}
