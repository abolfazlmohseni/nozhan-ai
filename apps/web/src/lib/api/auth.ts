// src/lib/api/auth.ts
import { apiRequest, configureApiAuth } from './client';
import { AuthMeResponse } from './types';

export interface VerifyOtpResponse {
    user: {
        id: string;
        phone: string;
        fullName?: string | null;
        email?: string | null;
    };
    accessToken: string;
    tokenType: string;
    expiresAt: string;
}

export const authApi = {
    requestOtp(phone: string) {
        return apiRequest<void>('/auth/otp/request', {
            method: 'POST',
            body: { phone },
            skipAuth: true,
        });
    },

    async verifyOtp(phone: string, code: string) {
        const res = await apiRequest<VerifyOtpResponse>('/auth/otp/verify', {
            method: 'POST',
            body: { phone, code },
            skipAuth: true,
        });
        configureApiAuth({
            getAccessToken: () =>
                typeof window !== 'undefined' ? localStorage.getItem('noujan_access_token') : null,
            setAccessToken: (token) => {
                if (typeof window === 'undefined') return;
                if (token) localStorage.setItem('noujan_access_token', token);
                else localStorage.removeItem('noujan_access_token');
            },
        });
        if (typeof window !== 'undefined' && res.data?.accessToken) {
            localStorage.setItem('noujan_access_token', res.data.accessToken);
        }
        return res;
    },

    me() {
        return apiRequest<AuthMeResponse>('/auth/me');
    },

    switchContext(companyId: string | null, projectId: string | null) {
        return apiRequest('/auth/context/switch', {
            method: 'POST',
            body: { companyId, projectId },
        });
    },

    async logout() {
        try {
            return await apiRequest<void>('/auth/logout', { method: 'POST' });
        } finally {
            if (typeof window !== 'undefined') {
                localStorage.removeItem('noujan_access_token');
            }
        }
    },
};
