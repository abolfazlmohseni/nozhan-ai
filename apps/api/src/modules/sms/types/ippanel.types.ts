export interface IppanelPatternRequest { sending_type: 'pattern'; from_number: string; code: string; recipients: [string]; params: Record<string, string> }
export interface IppanelResponseMeta { status: boolean; message: string; message_code: string }
export interface IppanelResponse<T> { data: T | null; meta: IppanelResponseMeta }
export interface IppanelSendData { message_outbox_ids: number[] }
export interface IppanelPatternVariable { name: string; type: string; len: number }
export interface IppanelPattern { pattern_code: string; pattern_message: string; title: string | null; pattern_status: string; pattern_status_id: number; variable: IppanelPatternVariable[] }
export interface IppanelPaginationMeta extends IppanelResponseMeta { current_page: number; last_page: number; per_page: number; total: number }
export interface IppanelPaginatedResponse<T> { data: T[] | null; meta: IppanelPaginationMeta }
