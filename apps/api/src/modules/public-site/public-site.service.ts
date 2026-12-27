
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { AuditSource, AuditStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import { ServicesCatalogService } from '../catalog/services.catalog.service.js';

export const PUBLIC_CONTENT_KEYS = [
  'site', 'hero', 'services', 'pricing', 'portfolio', 'templates',
  'team', 'testimonials', 'faqs', 'process', 'seo',
] as const;
type PublicContentKey = (typeof PUBLIC_CONTENT_KEYS)[number];
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

@Injectable()
export class PublicSiteService {
  constructor(private readonly db: PrismaService, private readonly authorization: AuthorizationService, private readonly catalog: ServicesCatalogService) {}

  private assertKey(value: string): asserts value is PublicContentKey {
    if (!(PUBLIC_CONTENT_KEYS as readonly string[]).includes(value)) throw new NotFoundException('PUBLIC_CONTENT_NOT_FOUND');
  }

  async getSite() {
    const records = await this.db.publicContent.findMany({
      where: { key: { in: [...PUBLIC_CONTENT_KEYS] }, isPublished: true },
      select: { key: true, payload: true, publishedAt: true, updatedAt: true },
    });
    const byKey = new Map(records.map(record => [record.key, record]));
    const services = await this.catalog.listPublic();
    return {
      sections: Object.fromEntries(PUBLIC_CONTENT_KEYS.map(key => {
        if (key === 'services' || key === 'pricing') return [key, { data: services, publishedAt: null }];
        const record = byKey.get(key);
        return [key, record ? { data: this.decorate(key, record.payload), publishedAt: record.publishedAt } : null];
      })),
    };
  }

  async getContent(key: string) {
    this.assertKey(key);
    if (key === 'services' || key === 'pricing') {
      const services = await this.catalog.listPublic();
      return { key, data: services, publishedAt: null };
    }
    const record = await this.db.publicContent.findFirst({ where: { key, isPublished: true } });
    if (!record) throw new NotFoundException('PUBLIC_CONTENT_NOT_FOUND');
    return { key: record.key, data: this.decorate(key, record.payload), publishedAt: record.publishedAt };
  }

  async getAdminContent() {
    const records = await this.db.publicContent.findMany({ where: { key: { not: 'pricing' } }, orderBy: { key: 'asc' } });
    return records.map(record => ({
      key: record.key,
      data: record.payload,
      isPublished: record.isPublished,
      publishedAt: record.publishedAt,
      updatedAt: record.updatedAt,
    }));
  }

  async getAdminContentByKey(key: string) {
    this.assertKey(key);
    if (key === 'pricing') throw new NotFoundException('PRICING_IS_MANAGED_BY_CATALOG');
    const record = await this.db.publicContent.findUnique({ where: { key } });
    if (!record) throw new NotFoundException('PUBLIC_CONTENT_NOT_FOUND');
    return { key: record.key, data: record.payload, isPublished: record.isPublished, publishedAt: record.publishedAt, updatedAt: record.updatedAt };
  }

  async getPublicPageSettings(pageKey: string) {
    this.assertPageKey(pageKey);
    const record = await this.db.pageSettings.findFirst({ where: { pageKey, isPublished: true } });
    if (!record) throw new NotFoundException('PAGE_SETTINGS_NOT_FOUND');
    return { pageKey: record.pageKey, settings: record.settings, publishedAt: record.publishedAt };
  }

  async listAdminPageSettings(actorId: string) {
    await this.assertCanManage(actorId);
    return this.db.pageSettings.findMany({ orderBy: { pageKey: 'asc' } });
  }

  async getAdminPageSettings(pageKey: string, actorId: string) {
    await this.assertCanManage(actorId);
    this.assertPageKey(pageKey);
    const record = await this.db.pageSettings.findUnique({ where: { pageKey } });
    return record ?? { pageKey, settings: {}, isPublished: false, publishedAt: null, updatedAt: null };
  }

  async savePageSettings(pageKey: string, raw: unknown, actorId: string) {
    await this.assertCanManage(actorId);
    this.assertPageKey(pageKey);
    if (!isRecord(raw) || typeof raw.isPublished !== 'boolean' || !isRecord(raw.settings)) throw new BadRequestException('INVALID_PAGE_SETTINGS');
    const isPublished = raw.isPublished as boolean;
    if (JSON.stringify(raw.settings).length > 100_000) throw new BadRequestException('PAGE_SETTINGS_TOO_LARGE');
    const now = new Date();
    const saved = await this.db.$transaction(async tx => {
      const record = await tx.pageSettings.upsert({
        where: { pageKey },
        create: { pageKey, settings: raw.settings as Prisma.InputJsonValue, isPublished, publishedAt: isPublished ? now : null },
        update: { settings: raw.settings as Prisma.InputJsonValue, isPublished, publishedAt: isPublished ? now : null },
      });
      await tx.auditLog.create({ data: {
        actorId, action: 'page_settings.updated', resourceType: 'PageSettings', resourceId: record.id,
        source: AuditSource.API, status: AuditStatus.SUCCESS,
        newValues: { pageKey, isPublished: record.isPublished },
      } });
      return record;
    });
    return { pageKey: saved.pageKey, isPublished: saved.isPublished, updatedAt: saved.updatedAt };
  }

  private assertPageKey(value: string) {
    if (value.length > 150 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) throw new BadRequestException('INVALID_PAGE_KEY');
  }

  async getItem(collection: 'portfolio' | 'templates', slug: string) {
    const { data } = await this.getContent(collection);
    const items = Array.isArray(data) ? data : isRecord(data) && Array.isArray(data.items) ? data.items : [];
    const item = items.find(value => isRecord(value) && value.slug === slug);
    if (!item) throw new NotFoundException('PUBLIC_ITEM_NOT_FOUND');
    return item;
  }

  private decorate(key: PublicContentKey, payload: Prisma.JsonValue) {
    if (key !== 'portfolio') return payload;
    const items = Array.isArray(payload) ? payload : isRecord(payload) && Array.isArray(payload.items) ? payload.items : [];
    const counts = new Map<string, number>();
    for (const item of items) {
      if (!isRecord(item)) continue;
      const category = typeof item.categoryId === 'string' ? item.categoryId : typeof item.category === 'string' ? item.category : undefined;
      if (category) counts.set(category, (counts.get(category) ?? 0) + 1);
    }
    const categoryCounts = [...counts.entries()].map(([category, count]) => ({ category, count })).sort((a, b) => a.category.localeCompare(b.category));
    return Array.isArray(payload)
      ? { items: payload, categoryCounts }
      : { ...(isRecord(payload) ? payload : {}), categoryCounts };
  }

  async saveContent(key: string, raw: unknown, actorId: string) {
    this.assertKey(key);
    if (key === 'pricing') throw new BadRequestException('PRICING_IS_MANAGED_BY_CATALOG');
    if (!isRecord(raw) || typeof raw.isPublished !== 'boolean' || !Object.hasOwn(raw, 'data') || !(isRecord(raw.data) || Array.isArray(raw.data))) throw new BadRequestException('INVALID_CONTENT_PAYLOAD');
    const isPublished = raw.isPublished;
    if (JSON.stringify(raw.data).length > 1_000_000) throw new BadRequestException('PUBLIC_CONTENT_TOO_LARGE');
    const now = new Date();
    const record = await this.db.$transaction(async tx => {
      const saved = await tx.publicContent.upsert({
        where: { key },
        create: { key, payload: raw.data as Prisma.InputJsonValue, isPublished, publishedAt: isPublished ? now : null },
        update: { payload: raw.data as Prisma.InputJsonValue, isPublished, publishedAt: isPublished ? now : null },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          action: 'public_content.updated',
          resourceType: 'PublicContent',
          resourceId: saved.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { key, isPublished },
        },
      });
      return saved;
    });
    return { key: record.key, isPublished: record.isPublished, updatedAt: record.updatedAt };
  }

  async assertCanManage(actorId: string, permissionCode = 'public-content.manage') {
    await this.authorization.requireSystemPermission(actorId, permissionCode);
  }

}
