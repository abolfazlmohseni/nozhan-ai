// Internal contract only; not a validated HTTP DTO.
export interface UpdateEventBindingDto {
  eventKey: string;
  senderId: string;
  patternId: string;
  variableMapping: Record<string, string>;
}
