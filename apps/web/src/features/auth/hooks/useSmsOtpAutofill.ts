"use client";

import { useEffect, useRef } from "react";

interface OtpCredentialResult {
    code?: string;
}

interface OtpCredentialRequestOptions {
    otp?: {
        transport?: Array<"sms">;
    };
    signal?: AbortSignal;
}

export function extractSixDigitCode(raw: string): string {
    const persianDigits = "۰۱۲۳۴۵۶۷۸۹";
    const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
    let asciiDigits = "";

    for (const ch of raw) {
        const pIdx = persianDigits.indexOf(ch);
        if (pIdx !== -1) {
            asciiDigits += String(pIdx);
            continue;
        }
        const aIdx = arabicDigits.indexOf(ch);
        if (aIdx !== -1) {
            asciiDigits += String(aIdx);
            continue;
        }
        if (/[0-9]/.test(ch)) {
            asciiDigits += ch;
        }
    }

    const matchedSix = asciiDigits.match(/\d{6}/);
    if (matchedSix) return matchedSix[0];
    return asciiDigits.slice(0, 6);
}

export function useSmsOtpAutofill(
    enabled: boolean,
    onCodeReceived: (sixDigitCode: string) => void
) {
    const callbackRef = useRef(onCodeReceived);

    useEffect(() => {
        callbackRef.current = onCodeReceived;
    }, [onCodeReceived]);

    useEffect(() => {
        if (!enabled || typeof window === "undefined") return;

        const creds = navigator.credentials as
            | {
                get?: (options: OtpCredentialRequestOptions) => Promise<OtpCredentialResult | null>;
            }
            | undefined;

        if (!creds?.get || typeof AbortController === "undefined") return;

        const abortController = new AbortController();

        creds
            .get({
                otp: { transport: ["sms"] },
                signal: abortController.signal,
            })
            .then((credential) => {
                if (abortController.signal.aborted || !credential?.code) return;
                const cleanCode = extractSixDigitCode(credential.code);
                if (cleanCode.length > 0) {
                    callbackRef.current(cleanCode);
                }
            })
            .catch(() => {
                // در مرورگرهای دسکتاپ یا حالتی که کاربر لغو کند نادیده گرفته می‌شود
            });

        return () => {
            abortController.abort();
        };
    }, [enabled]);
}