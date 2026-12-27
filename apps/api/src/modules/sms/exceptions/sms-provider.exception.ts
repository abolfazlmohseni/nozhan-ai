export class SmsProviderException extends Error {
  constructor(public readonly errorCode: string, message: string, public readonly httpStatus?: number) { super(message); this.name = 'SmsProviderException'; }
}
