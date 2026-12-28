'use client';

import { useCallback, useEffect, useState } from 'react';
import { authApi } from '@/lib/api/auth';
import { ApiClientError, AuthMeResponse } from '@/lib/api/types';

type AuthStep = 'idle' | 'otp_sent' | 'verifying' | 'authenticated';

export function useAuthSession() {
    const [me, setMe] = useState<AuthMeResponse | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [step, setStep] = useState<AuthStep>('idle');
    const [error, setError] = useState<ApiClientError | null>(null);

    const refreshMe = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await authApi.me();
            setMe(res.data);
            setStep('authenticated');
        } catch (err) {
            setMe(null);
            setStep('idle');
            if (err instanceof ApiClientError && err.status !== 401) {
                setError(err);
            }
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let cancelled = false;
        authApi
            .me()
            .then((res) => {
                if (cancelled) return;
                setMe(res.data);
                setStep('authenticated');
                setError(null);
            })
            .catch((err) => {
                if (cancelled) return;
                setMe(null);
                setStep('idle');
                if (err instanceof ApiClientError && err.status !== 401) {
                    setError(err);
                }
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const requestOtp = useCallback(async (phone: string) => {
        setError(null);
        try {
            await authApi.requestOtp(phone);
            setStep('otp_sent');
            return true;
        } catch (err) {
            if (err instanceof ApiClientError) setError(err);
            return false;
        }
    }, []);

    const verifyOtp = useCallback(
        async (phone: string, code: string) => {
            setError(null);
            setStep('verifying');
            try {
                await authApi.verifyOtp(phone, code);
                await refreshMe();
                return true;
            } catch (err) {
                setStep('otp_sent');
                if (err instanceof ApiClientError) setError(err);
                return false;
            }
        },
        [refreshMe],
    );

    const switchContext = useCallback(
        async (companyId: string | null, projectId: string | null) => {
            setError(null);
            try {
                await authApi.switchContext(companyId, projectId);
                await refreshMe();
                return true;
            } catch (err) {
                if (err instanceof ApiClientError) setError(err);
                return false;
            }
        },
        [refreshMe],
    );

    const logout = useCallback(async () => {
        await authApi.logout();
        setMe(null);
        setStep('idle');
    }, []);

    return {
        me,
        user: me?.user ?? null,
        activeContext: me?.activeContext ?? null,
        permissions: me?.permissions ?? [],
        loading,
        step,
        error,
        refreshMe,
        requestOtp,
        verifyOtp,
        switchContext,
        logout,
    };
}
