// src/lib/api/types.ts
export interface ApiFieldError {
    field: string;
    code: string;
}

export interface ApiErrorEnvelope {
    code: string;
    message: string;
    fieldErrors: ApiFieldError[];
    requestId: string;
    status: number;
}

export class ApiClientError extends Error {
    readonly code: string;
    readonly fieldErrors: ApiFieldError[];
    readonly requestId: string;
    readonly status: number;

    constructor(envelope: ApiErrorEnvelope) {
        super(envelope.message);
        this.name = 'ApiClientError';
        this.code = envelope.code;
        this.fieldErrors = envelope.fieldErrors ?? [];
        this.requestId = envelope.requestId;
        this.status = envelope.status;
    }
}

export interface AuthUser {
    id: string;
    phone: string;
    fullName?: string | null;
    email?: string | null;
}

export interface AuthMeResponse {
    user: AuthUser;
    activeContext?: {
        companyId: string | null;
        projectId: string | null;
    };
    permissions?: string[];
    memberships?: unknown[];
}
