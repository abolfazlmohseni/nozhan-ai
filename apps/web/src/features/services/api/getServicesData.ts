import { publicApi } from '@/lib/api/public';
import { normalizeList, ServiceItem } from '@/types/catalog';

export interface ServicesQuery {
    category?: string;
    search?: string;
}

export async function getServicesData(
    query?: ServicesQuery,
    fallbackItems: ServiceItem[] = [],
): Promise<{ items: ServiceItem[]; fromApi: boolean; requestId?: string }> {
    try {
        const res = await publicApi.listServices(query);
        const items = normalizeList<ServiceItem>(res.data);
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

export async function getServiceDetail(slug: string): Promise<ServiceItem | null> {
    try {
        const res = await publicApi.getServiceBySlug(slug);
        return res.data ?? null;
    } catch {
        return null;
    }
}
