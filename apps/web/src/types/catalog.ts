export type IrrAmount = number | string;

export interface ServiceItem {
    id: string;
    slug: string;
    title: string;
    summary?: string;
    category?: string;
    basePriceIrr?: IrrAmount | null;
}

export interface TemplateItem {
    id: string;
    slug: string;
    title: string;
    description?: string;
    previewUrl?: string;
    priceIrr?: IrrAmount | null;
}

export interface PaginatedResponse<T> {
    items?: T[];
    data?: T[];
}

export function normalizeList<T>(payload: PaginatedResponse<T> | T[] | null | undefined): T[] {
    if (Array.isArray(payload)) return payload;
    if (!payload || typeof payload !== 'object') return [];
    if (Array.isArray(payload.items)) return payload.items;
    if (Array.isArray(payload.data)) return payload.data;
    return [];
}

export function formatIrrToToman(amount: IrrAmount | null | undefined): string | null {
    if (amount === null || amount === undefined || amount === '') return null;
    const numeric = typeof amount === 'string' ? Number(amount) : amount;
    if (!Number.isFinite(numeric)) return null;
    const toman = Math.round(numeric / 10);
    return `${toman.toLocaleString('fa-IR')} تومان`;
}
