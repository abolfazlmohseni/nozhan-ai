import {
    apiRequest,
    setInMemoryAccessToken,
} from "./client";
import { AuthMeResponse } from "./types";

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
        return apiRequest<void>("/auth/otp/request", {
            method: "POST",
            body: { phone },
            skipAuth: true,
        });
    },

    async verifyOtp(phone: string, code: string) {
        const res = await apiRequest<VerifyOtpResponse>("/auth/otp/verify", {
            method: "POST",
            body: { phone, code },
            skipAuth: true,
        });
        if (res.data?.accessToken) {
            setInMemoryAccessToken(res.data.accessToken);
        }
        return res;
    },

    me() {
        return apiRequest<AuthMeResponse>("/auth/me");
    },

    switchContext(companyId: string | null, projectId: string | null) {
        return apiRequest("/auth/context/switch", {
            method: "POST",
            body: { companyId, projectId },
        });
    },

    async logout() {
        try {
            return await apiRequest<void>("/auth/logout", { method: "POST" });
        } finally {
            setInMemoryAccessToken(null);
        }
    },
};
