export interface SendPatternSmsInput { recipient: string; sender: string; patternCode: string; params: Record<string, string> }
export interface SendPatternSmsResult { status: 'ACCEPTED' | 'FAILED' | 'UNKNOWN' | 'SIMULATED'; providerMessageId?: string; errorCode?: string }
export interface SmsProviderSender { phoneNumber: string; title?: string; isAvailable: boolean }
export interface SmsProviderPatternVariable { name: string; dataType?: string; maxLength?: number; isRequired: boolean }
export interface SmsProviderPattern { patternCode: string; title?: string; content: string; status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'UNKNOWN'; providerStatus?: string; variables: SmsProviderPatternVariable[] }
