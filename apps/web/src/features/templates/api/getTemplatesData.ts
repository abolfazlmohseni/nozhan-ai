import { publicApi } from '@/lib/api/public';
import { normalizeList, TemplateItem } from '@/types/catalog';

export interface TemplatesQuery {
    category?: string;
    search?: string;
}

export async function getTemplatesData(
    query?: TemplatesQuery,
    fallbackItems: TemplateItem[] = [],
): Promise<{ items: TemplateItem[]; fromApi: boolean; requestId?: string }> {
    try {
        const res = await publicApi.listTemplates();
        let items = normalizeList<TemplateItem>(res.data);
        if (query?.search?.trim()) {
            const q = query.search.trim().toLowerCase();
            items = items.filter((item) =>
                `${item.title ?? ""} ${item.description ?? ""}`.toLowerCase().includes(q)
            );
        }
        return {
            items: items.length > 0 ? items : fallbackItems,
            fromApi: true,
            requestId: res.requestId,
        };
    } catch {
        return {
            items: fallbackItems,
            fromApi: false,
        };
    }
}

export async function getTemplateDetail(slug: string): Promise<TemplateItem | null> {
    try {
        const res = await publicApi.getTemplateBySlug(slug);
        return res.data ?? null;
    } catch {
        return null;
    }
}
