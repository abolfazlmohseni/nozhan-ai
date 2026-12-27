import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { ArticleStatus } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ARTICLE_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('INVALID_REQUEST_BODY');
  }
  return value as Record<string, unknown>;
}

function parseStringList(value: unknown, code: string): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length > 50 || !value.every(i => typeof i === 'string' && i.trim().length > 0 && i.length <= 100)) {
    throw new BadRequestException(code);
  }
  return [...new Set(value.map(i => i.trim()))];
}

@Injectable()
export class CmsService {
  constructor(
    private readonly db: PrismaService,
    private readonly access: AuthorizationService,
  ) {}

  // =========================================================================
  // Public Blog & Articles
  // =========================================================================

  async listPublicCategories() {
    return this.db.articleCategory.findMany({
      where: { isPublished: true, deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { articles: { where: { status: ArticleStatus.PUBLISHED, deletedAt: null } } } } },
    });
  }

  async listPublicArticles(query: { categorySlug?: string; tag?: string; q?: string; page?: string; limit?: string }) {
    const page = query.page === undefined ? 1 : Number(query.page);
    const limit = query.limit === undefined ? 12 : Number(query.limit);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
      throw new BadRequestException('INVALID_PAGINATION');
    }

    const where: Prisma.ArticleWhereInput = {
      status: ArticleStatus.PUBLISHED,
      deletedAt: null,
      ...(query.categorySlug ? { category: { slug: query.categorySlug.trim(), isPublished: true, deletedAt: null } } : {}),
      ...(query.q?.trim()
        ? {
            OR: [
              { title: { contains: query.q.trim(), mode: 'insensitive' } },
              { excerpt: { contains: query.q.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      this.db.article.count({ where }),
      this.db.article.findMany({
        where,
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          slug: true,
          title: true,
          excerpt: true,
          coverAssetId: true,
          publishedAt: true,
          readingTimeMinutes: true,
          viewCount: true,
          tags: true,
          category: { select: { id: true, slug: true, name: true } },
          author: { select: { firstName: true, lastName: true } },
        },
      }),
    ]);

    return {
      items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async getPublicArticleBySlug(slug: string) {
    const article = await this.db.article.findFirst({
      where: { slug, status: ArticleStatus.PUBLISHED, deletedAt: null },
      include: {
        category: { select: { id: true, slug: true, name: true } },
        author: { select: { firstName: true, lastName: true } },
      },
    });
    if (!article) throw new NotFoundException('ARTICLE_NOT_FOUND');

    // Non-blocking view counter increment
    void this.db.article.update({ where: { id: article.id }, data: { viewCount: { increment: 1 } } }).catch(() => undefined);
    return article;
  }

  // =========================================================================
  // Admin Categories & Articles
  // =========================================================================

  async listAdminCategories(actorId: string) {
    await this.access.requireSystemPermission(actorId, 'public-content.manage');
    return this.db.articleCategory.findMany({
      where: { deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  async createCategory(actorId: string, raw: unknown) {
    await this.access.requireSystemPermission(actorId, 'public-content.manage');
    const body = asRecord(raw);
    if (typeof body.slug !== 'string' || !SLUG_RE.test(body.slug) || body.slug.length > 150) throw new BadRequestException('INVALID_SLUG');
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.length > 150) throw new BadRequestException('INVALID_NAME');
    try {
      return await this.db.articleCategory.create({
        data: {
          slug: body.slug,
          name: body.name.trim(),
          description: typeof body.description === 'string' && body.description.trim() ? body.description.trim().slice(0, 500) : null,
          sortOrder: Number.isSafeInteger(body.sortOrder) ? (body.sortOrder as number) : 0,
          isPublished: body.isPublished === undefined ? true : body.isPublished === true,
        },
      });
    } catch (error) {
      if (this.isUnique(error)) throw new ConflictException('ARTICLE_CATEGORY_SLUG_EXISTS');
      throw error;
    }
  }

  async listAdminArticles(actorId: string, query: { status?: string; categoryId?: string }) {
    await this.access.requireSystemPermission(actorId, 'public-content.manage');
    const where: Prisma.ArticleWhereInput = {
      deletedAt: null,
      ...(query.status && (ARTICLE_STATUSES as readonly string[]).includes(query.status) ? { status: query.status as ArticleStatus } : {}),
      ...(query.categoryId && UUID_RE.test(query.categoryId) ? { categoryId: query.categoryId } : {}),
    };
    return this.db.article.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { category: { select: { id: true, slug: true, name: true } } },
    });
  }

  async createArticle(actorId: string, raw: unknown) {
    await this.access.requireSystemPermission(actorId, 'public-content.manage');
    const body = asRecord(raw);
    if (typeof body.slug !== 'string' || !SLUG_RE.test(body.slug) || body.slug.length > 200) throw new BadRequestException('INVALID_SLUG');
    if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 250) throw new BadRequestException('INVALID_TITLE');
    if (typeof body.body !== 'string' || !body.body.trim()) throw new BadRequestException('INVALID_BODY');

    const status = body.status === undefined ? ArticleStatus.DRAFT : body.status;
    if (typeof status !== 'string' || !(ARTICLE_STATUSES as readonly string[]).includes(status)) {
      throw new BadRequestException('INVALID_ARTICLE_STATUS');
    }
    const categoryId = this.optionalUuid(body.categoryId, 'INVALID_CATEGORY_ID');
    const coverAssetId = this.optionalUuid(body.coverAssetId, 'INVALID_COVER_ASSET_ID');
    const tags = parseStringList(body.tags, 'INVALID_TAGS') ?? [];
    const keywords = parseStringList(body.keywords, 'INVALID_KEYWORDS') ?? [];
    const wordCount = body.body.trim().split(/\s+/).length;
    const readingTimeMinutes = Number.isSafeInteger(body.readingTimeMinutes) && (body.readingTimeMinutes as number) >= 1
      ? (body.readingTimeMinutes as number)
      : Math.max(1, Math.ceil(wordCount / 200));

    try {
      return await this.db.article.create({
        data: {
          slug: body.slug,
          title: body.title.trim(),
          excerpt: typeof body.excerpt === 'string' && body.excerpt.trim() ? body.excerpt.trim().slice(0, 600) : null,
          body: body.body,
          categoryId,
          coverAssetId,
          status: status as ArticleStatus,
          publishedAt: status === ArticleStatus.PUBLISHED ? new Date() : null,
          readingTimeMinutes,
          tags: tags as Prisma.InputJsonValue,
          metaTitle: typeof body.metaTitle === 'string' && body.metaTitle.trim() ? body.metaTitle.trim().slice(0, 200) : null,
          metaDescription: typeof body.metaDescription === 'string' && body.metaDescription.trim() ? body.metaDescription.trim().slice(0, 500) : null,
          canonicalUrl: typeof body.canonicalUrl === 'string' && body.canonicalUrl.trim() ? body.canonicalUrl.trim().slice(0, 2048) : null,
          keywords: keywords as Prisma.InputJsonValue,
          authorUserId: actorId,
        },
      });
    } catch (error) {
      if (this.isUnique(error)) throw new ConflictException('ARTICLE_SLUG_EXISTS');
      throw error;
    }
  }

  async updateArticle(actorId: string, articleId: string, raw: unknown) {
    await this.access.requireSystemPermission(actorId, 'public-content.manage');
    const body = asRecord(raw);
    const existing = await this.db.article.findFirst({ where: { id: articleId, deletedAt: null } });
    if (!existing) throw new NotFoundException('ARTICLE_NOT_FOUND');

    const data: Prisma.ArticleUncheckedUpdateInput = {};
    if (body.slug !== undefined) {
      if (typeof body.slug !== 'string' || !SLUG_RE.test(body.slug) || body.slug.length > 200) throw new BadRequestException('INVALID_SLUG');
      data.slug = body.slug;
    }
    if (body.title !== undefined) {
      if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 250) throw new BadRequestException('INVALID_TITLE');
      data.title = body.title.trim();
    }
    if (body.excerpt !== undefined) data.excerpt = typeof body.excerpt === 'string' && body.excerpt.trim() ? body.excerpt.trim().slice(0, 600) : null;
    if (body.body !== undefined) {
      if (typeof body.body !== 'string' || !body.body.trim()) throw new BadRequestException('INVALID_BODY');
      data.body = body.body;
    }
    if (body.categoryId !== undefined) data.categoryId = this.optionalUuid(body.categoryId, 'INVALID_CATEGORY_ID');
    if (body.coverAssetId !== undefined) data.coverAssetId = this.optionalUuid(body.coverAssetId, 'INVALID_COVER_ASSET_ID');
    if (body.tags !== undefined) data.tags = parseStringList(body.tags, 'INVALID_TAGS') as Prisma.InputJsonValue;
    if (body.keywords !== undefined) data.keywords = parseStringList(body.keywords, 'INVALID_KEYWORDS') as Prisma.InputJsonValue;
    if (body.metaTitle !== undefined) data.metaTitle = typeof body.metaTitle === 'string' && body.metaTitle.trim() ? body.metaTitle.trim().slice(0, 200) : null;
    if (body.metaDescription !== undefined) data.metaDescription = typeof body.metaDescription === 'string' && body.metaDescription.trim() ? body.metaDescription.trim().slice(0, 500) : null;
    if (body.canonicalUrl !== undefined) data.canonicalUrl = typeof body.canonicalUrl === 'string' && body.canonicalUrl.trim() ? body.canonicalUrl.trim().slice(0, 2048) : null;
    if (body.status !== undefined) {
      if (typeof body.status !== 'string' || !(ARTICLE_STATUSES as readonly string[]).includes(body.status)) throw new BadRequestException('INVALID_ARTICLE_STATUS');
      data.status = body.status as ArticleStatus;
      if (body.status === ArticleStatus.PUBLISHED && !existing.publishedAt) data.publishedAt = new Date();
    }

    try {
      return await this.db.article.update({ where: { id: articleId }, data });
    } catch (error) {
      if (this.isUnique(error)) throw new ConflictException('ARTICLE_SLUG_EXISTS');
      throw error;
    }
  }

  async publishArticle(actorId: string, articleId: string) {
    await this.access.requireSystemPermission(actorId, 'public-content.manage');
    const existing = await this.db.article.findFirst({ where: { id: articleId, deletedAt: null } });
    if (!existing) throw new NotFoundException('ARTICLE_NOT_FOUND');
    return this.db.article.update({
      where: { id: articleId },
      data: { status: ArticleStatus.PUBLISHED, publishedAt: existing.publishedAt ?? new Date() },
    });
  }

  async removeArticle(actorId: string, articleId: string) {
    await this.access.requireSystemPermission(actorId, 'public-content.manage');
    const res = await this.db.article.updateMany({
      where: { id: articleId, deletedAt: null },
      data: { deletedAt: new Date(), status: ArticleStatus.ARCHIVED },
    });
    if (!res.count) throw new NotFoundException('ARTICLE_NOT_FOUND');
    return { id: articleId, deleted: true };
  }

  private optionalUuid(value: unknown, code: string): string | null {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string' || !UUID_RE.test(value)) throw new BadRequestException(code);
    return value;
  }

  private isUnique(error: unknown): boolean {
    return !!error && typeof error === 'object' && 'code' in error && error.code === 'P2002';
  }
}
