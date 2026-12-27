export function normalizeIranMobile(value: string): string {
  const phone = value.trim();
  if (/^09[0-9]{9}$/.test(phone)) return '+98' + phone.slice(1);
  if (/^\+989[0-9]{9}$/.test(phone)) return phone;
  if (/^989[0-9]{9}$/.test(phone)) return '+' + phone;
  throw new Error('SMS_INVALID_RECIPIENT');
}
export function maskPhone(value: string): string {
  const phone = normalizeIranMobile(value);
  return phone.slice(0, 4) + '******' + phone.slice(-3);
}
