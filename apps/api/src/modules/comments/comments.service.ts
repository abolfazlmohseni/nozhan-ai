import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  AuditSource,
  AuditStatus,
  CommentReactionType,
  CommentStatus,
  CommentTargetType,
} from '../../generated/prisma/enums.js';
import { normalizeClientIp } from '../../common/security/iran-ip.ranges.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';

const TARGET_TYPES = ['ARTICLE', 'SERVICE', 'PORTFOLIO', 'TUTORIAL', 'CUSTOM'] as const;
const SETTINGS_SCOPES = ['GLOBAL', ...TARGET_TYPES] as const;
const MODERATE_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'SPAM', 'HIDDEN'] as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /(?:https?:\/\/|www\.)[^\s]+/gi;

export interface EffectiveCommentSettings {
  scopeKey: string;
  commentsEnabled: boolean;
  requireApproval: boolean;
  autoApproveVerifiedUsers: boolean;
  allowGuestComments: boolean;
  allowRatings: boolean;
  maxNestingDepth: number;
  maxBodyLength: number;
  maxLinksAllowed: number;
  editWindowMinutes: number;
  blockedWords: string[];
}

export const DEFAULT_COMMENT_SETTINGS: EffectiveCommentSettings = {
  scopeKey: 'GLOBAL',
  commentsEnabled: true,
  requireApproval: true,
  autoApproveVerifiedUsers: false,
  allowGuestComments: true,
  allowRatings: true,
  maxNestingDepth: 5,
  maxBodyLength: 2000,
  maxLinksAllowed: 2,
  editWindowMinutes: 15,
  blockedWords: [],
};

export interface CommentTreeNode {
  id: string;
  targetType: CommentTargetType;
  targetId: string;
  parentId: string | null;
  rootId: string | null;
  depth: number;
  author: {
    userId: string | null;
    displayName: string;
    isVerifiedUser: boolean;
    isOfficialStaff: boolean;
  };
  body: string;
  rating: number | null;
  status: CommentStatus;
  isPinned: boolean;
  isOfficialReply: boolean;
  likesCount: number;
  dislikesCount: number;
  myReaction: CommentReactionType | null;
  canEdit: boolean;
  canDelete: boolean;
  editedAt: Date | null;
  createdAt: Date;
  replies: CommentTreeNode[];
}

interface OptionalAuthUser {
  id: string;
  firstName: string | null;
  lastName: string | null;
  phone: string;
  phoneVerifiedAt: Date | null;
  isActiveStaff: boolean;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('INVALID_REQUEST_BODY');
  }
  return value as Record<string, unknown>;
}

export function buildCommentTree(
  flatNodes: Array<Omit<CommentTreeNode, 'replies'>>,
): CommentTreeNode[] {
  const byId = new Map<string, CommentTreeNode>();
  for (const node of flatNodes) {
    byId.set(node.id, { ...node, replies: [] });
  }
  const roots: CommentTreeNode[] = [];
  for (const node of flatNodes) {
    const current = byId.get(node.id)!;
    if (current.parentId && byId.has(current.parentId)) {
      byId.get(current.parentId)!.replies.push(current);
    } else if (current.depth === 0 || !current.parentId) {
      roots.push(current);
    } else {
      // Orphaned reply whose parent was hidden/deleted: attach to root if present, else top-level
      if (current.rootId && byId.has(current.rootId)) {
        byId.get(current.rootId)!.replies.push(current);
      } else {
        roots.push(current);
      }
    }
  }
  return roots;
}

export function evaluateCommentSpam(
  body: string,
  settings: Pick<EffectiveCommentSettings, 'maxLinksAllowed' | 'blockedWords'>,
): { isSpam: boolean; reason: string | null } {
  const links = body.match(URL_RE) ?? [];
  if (links.length > settings.maxLinksAllowed) {
    return { isSpam: true, reason: `TOO_MANY_LINKS (${links.length} > ${settings.maxLinksAllowed})` };
  }
  const lowered = body.toLowerCase();
  for (const rawWord of settings.blockedWords) {
    const word = rawWord.trim().toLowerCase();
    if (word && lowered.includes(word)) {
      return { isSpam: true, reason: `BLOCKED_WORD:${word}` };
    }
  }
  return { isSpam: false, reason: null };
}

@Injectable()
export class CommentsService {
  constructor(
    private readonly db: PrismaService,
    private readonly access: AuthorizationService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  // -------------------------------------------------------------------------
  // Settings (GLOBAL + per targetType override)
  // -------------------------------------------------------------------------

  async getEffectiveSettings(targetType: CommentTargetType): Promise<EffectiveCommentSettings> {
    const rows = await this.db.commentSettings.findMany({
      where: { scopeKey: { in: ['GLOBAL', targetType] } },
    });
    const specific = rows.find(r => r.scopeKey === targetType);
    const globalRow = rows.find(r => r.scopeKey === 'GLOBAL');
    const chosen = specific ?? globalRow;
    if (!chosen) return { ...DEFAULT_COMMENT_SETTINGS, scopeKey: targetType };
    return this.serializeSettings(chosen);
  }

  async getPublicSettings(rawTargetType: string): Promise<EffectiveCommentSettings> {
    const targetType = this.parseTargetType(rawTargetType);
    const effective = await this.getEffectiveSettings(targetType);
    // Do not leak blockedWords list publicly
    return { ...effective, blockedWords: [] };
  }

  async listAdminSettings(actorId: string) {
    await this.requireModeratePermission(actorId);
    const rows = await this.db.commentSettings.findMany({ orderBy: { scopeKey: 'asc' } });
    return {
      defaults: DEFAULT_COMMENT_SETTINGS,
      overrides: rows.map(r => this.serializeSettings(r)),
    };
  }

  async upsertAdminSettings(actorId: string, rawScopeKey: string, raw: unknown, requestId?: string) {
    await this.requireModeratePermission(actorId);
    const scopeKey = rawScopeKey.trim().toUpperCase();
    if (!(SETTINGS_SCOPES as readonly string[]).includes(scopeKey)) {
      throw new BadRequestException('INVALID_COMMENT_SETTINGS_SCOPE');
    }
    const body = asRecord(raw);

    const existing = await this.db.commentSettings.findUnique({ where: { scopeKey } });
    const base = existing ? this.serializeSettings(existing) : DEFAULT_COMMENT_SETTINGS;

    const commentsEnabled = body.commentsEnabled !== undefined ? Boolean(body.commentsEnabled) : base.commentsEnabled;
    const requireApproval = body.requireApproval !== undefined ? Boolean(body.requireApproval) : base.requireApproval;
    const autoApproveVerifiedUsers =
      body.autoApproveVerifiedUsers !== undefined ? Boolean(body.autoApproveVerifiedUsers) : base.autoApproveVerifiedUsers;
    const allowGuestComments = body.allowGuestComments !== undefined ? Boolean(body.allowGuestComments) : base.allowGuestComments;
    const allowRatings = body.allowRatings !== undefined ? Boolean(body.allowRatings) : base.allowRatings;

    const maxNestingDepth = body.maxNestingDepth !== undefined ? Number(body.maxNestingDepth) : base.maxNestingDepth;
    if (!Number.isSafeInteger(maxNestingDepth) || maxNestingDepth < 1 || maxNestingDepth > 10) {
      throw new BadRequestException('INVALID_MAX_NESTING_DEPTH');
    }

    const maxBodyLength = body.maxBodyLength !== undefined ? Number(body.maxBodyLength) : base.maxBodyLength;
    if (!Number.isSafeInteger(maxBodyLength) || maxBodyLength < 50 || maxBodyLength > 10000) {
      throw new BadRequestException('INVALID_MAX_BODY_LENGTH');
    }

    const maxLinksAllowed = body.maxLinksAllowed !== undefined ? Number(body.maxLinksAllowed) : base.maxLinksAllowed;
    if (!Number.isSafeInteger(maxLinksAllowed) || maxLinksAllowed < 0 || maxLinksAllowed > 20) {
      throw new BadRequestException('INVALID_MAX_LINKS_ALLOWED');
    }

    const editWindowMinutes = body.editWindowMinutes !== undefined ? Number(body.editWindowMinutes) : base.editWindowMinutes;
    if (!Number.isSafeInteger(editWindowMinutes) || editWindowMinutes < 0 || editWindowMinutes > 1440) {
      throw new BadRequestException('INVALID_EDIT_WINDOW_MINUTES');
    }

    let blockedWords = base.blockedWords;
    if (body.blockedWords !== undefined) {
      if (!Array.isArray(body.blockedWords) || body.blockedWords.length > 500) {
        throw new BadRequestException('INVALID_BLOCKED_WORDS');
      }
      blockedWords = [
        ...new Set(
          body.blockedWords
            .filter((w): w is string => typeof w === 'string' && w.trim().length > 0)
            .map(w => w.trim().slice(0, 80)),
        ),
      ];
    }

    const saved = await this.db.commentSettings.upsert({
      where: { scopeKey },
      create: {
        scopeKey,
        commentsEnabled,
        requireApproval,
        autoApproveVerifiedUsers,
        allowGuestComments,
        allowRatings,
        maxNestingDepth,
        maxBodyLength,
        maxLinksAllowed,
        editWindowMinutes,
        blockedWords: blockedWords as Prisma.InputJsonValue,
        updatedById: actorId,
      },
      update: {
        commentsEnabled,
        requireApproval,
        autoApproveVerifiedUsers,
        allowGuestComments,
        allowRatings,
        maxNestingDepth,
        maxBodyLength,
        maxLinksAllowed,
        editWindowMinutes,
        blockedWords: blockedWords as Prisma.InputJsonValue,
        updatedById: actorId,
      },
    });

    await this.db.auditLog.create({
      data: {
        actorId,
        requestId: requestId ?? null,
        action: 'comments.settings.updated',
        resourceType: 'CommentSettings',
        resourceId: saved.id,
        source: AuditSource.API,
        status: AuditStatus.SUCCESS,
        newValues: { scopeKey, commentsEnabled, requireApproval, autoApproveVerifiedUsers, allowGuestComments, allowRatings, maxNestingDepth },
      },
    });

    return this.serializeSettings(saved);
  }

  // -------------------------------------------------------------------------
  // Public Reading (Nested Tree + Rating Stats)
  // -------------------------------------------------------------------------

  async listPublicComments(
    rawTargetType: string,
    rawTargetId: string,
    query: { page?: string; limit?: string; sort?: string },
    authorization?: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const targetType = this.parseTargetType(rawTargetType);
    const targetId = this.parseTargetId(rawTargetId);
    const settings = await this.getEffectiveSettings(targetType);
    const currentUser = await this.resolveOptionalUser(authorization);
    const voterKey = this.makeVoterKey(currentUser?.id ?? null, ipAddress, userAgent);

    const page = Math.max(1, Math.min(1000, Number(query.page) || 1));
    const limit = Math.max(1, Math.min(50, Number(query.limit) || 20));
    const sort = query.sort === 'oldest' ? 'oldest' : query.sort === 'popular' ? 'popular' : 'newest';

    const rootWhere: Prisma.CommentWhereInput = {
      targetType,
      targetId,
      parentId: null,
      status: CommentStatus.APPROVED,
      deletedAt: null,
    };

    const orderBy: Prisma.CommentOrderByWithRelationInput[] =
      sort === 'oldest'
        ? [{ isPinned: 'desc' }, { createdAt: 'asc' }]
        : sort === 'popular'
          ? [{ isPinned: 'desc' }, { likesCount: 'desc' }, { createdAt: 'desc' }]
          : [{ isPinned: 'desc' }, { createdAt: 'desc' }];

    const [totalRoots, roots, ratingAgg, totalApproved] = await Promise.all([
      this.db.comment.count({ where: rootWhere }),
      this.db.comment.findMany({
        where: rootWhere,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: {
          author: { select: { id: true, firstName: true, lastName: true, phoneVerifiedAt: true, staffMember: { select: { isActive: true, deletedAt: true, terminatedAt: true } } } },
        },
      }),
      this.db.comment.aggregate({
        where: { targetType, targetId, status: CommentStatus.APPROVED, deletedAt: null, rating: { not: null } },
        _avg: { rating: true },
        _count: { rating: true },
      }),
      this.db.comment.count({
        where: { targetType, targetId, status: CommentStatus.APPROVED, deletedAt: null },
      }),
    ]);

    const rootIds = roots.map(r => r.id);
    const replies = rootIds.length
      ? await this.db.comment.findMany({
          where: {
            rootId: { in: rootIds },
            parentId: { not: null },
            status: CommentStatus.APPROVED,
            deletedAt: null,
          },
          orderBy: [{ createdAt: 'asc' }],
          include: {
            author: { select: { id: true, firstName: true, lastName: true, phoneVerifiedAt: true, staffMember: { select: { isActive: true, deletedAt: true, terminatedAt: true } } } },
          },
        })
      : [];

    const allComments = [...roots, ...replies];
    const allIds = allComments.map(c => c.id);
    const myReactions = allIds.length
      ? await this.db.commentReaction.findMany({
          where: { commentId: { in: allIds }, voterKey },
          select: { commentId: true, type: true },
        })
      : [];
    const reactionByComment = new Map(myReactions.map(r => [r.commentId, r.type]));

    const nowMs = Date.now();
    const editWindowMs = settings.editWindowMinutes * 60 * 1000;

    const flatNodes = allComments.map(c => {
      const isAuthor = Boolean(currentUser && c.authorUserId === currentUser.id);
      const withinEditWindow = editWindowMs > 0 && nowMs - c.createdAt.getTime() <= editWindowMs;
      const isStaff = Boolean(c.author?.staffMember?.isActive && !c.author.staffMember.deletedAt && !c.author.staffMember.terminatedAt);
      const displayName = c.author
        ? [c.author.firstName, c.author.lastName].filter(Boolean).join(' ').trim() || 'کاربر عضو'
        : c.guestName || 'کاربر مهمان';

      return {
        id: c.id,
        targetType: c.targetType,
        targetId: c.targetId,
        parentId: c.parentId,
        rootId: c.rootId,
        depth: c.depth,
        author: {
          userId: c.authorUserId,
          displayName,
          isVerifiedUser: Boolean(c.author?.phoneVerifiedAt),
          isOfficialStaff: isStaff || c.isOfficialReply,
        },
        body: c.body,
        rating: c.rating,
        status: c.status,
        isPinned: c.isPinned,
        isOfficialReply: c.isOfficialReply,
        likesCount: c.likesCount,
        dislikesCount: c.dislikesCount,
        myReaction: reactionByComment.get(c.id) ?? null,
        canEdit: isAuthor && withinEditWindow,
        canDelete: isAuthor,
        editedAt: c.editedAt,
        createdAt: c.createdAt,
      };
    });

    const tree = buildCommentTree(flatNodes);

    return {
      items: tree,
      pagination: {
        page,
        limit,
        total: totalRoots,
        pages: Math.max(1, Math.ceil(totalRoots / limit)),
      },
      stats: {
        totalApproved,
        totalRoots,
        averageRating: ratingAgg._avg.rating ? Number(ratingAgg._avg.rating.toFixed(2)) : null,
        ratingCount: ratingAgg._count.rating,
      },
      settings: {
        commentsEnabled: settings.commentsEnabled,
        requireApproval: settings.requireApproval,
        allowGuestComments: settings.allowGuestComments,
        allowRatings: settings.allowRatings,
        maxNestingDepth: settings.maxNestingDepth,
        maxBodyLength: settings.maxBodyLength,
      },
    };
  }

  // -------------------------------------------------------------------------
  // Public Submission (Guest or Authenticated + Multi-Level Reply + Anti-Spam)
  // -------------------------------------------------------------------------

  async createComment(
    raw: unknown,
    authorization?: string,
    ipAddress?: string,
    userAgent?: string,
    requestId?: string,
  ) {
    const body = asRecord(raw);
    const targetType = this.parseTargetType(body.targetType);
    const targetId = this.parseTargetId(body.targetId);
    const settings = await this.getEffectiveSettings(targetType);

    if (!settings.commentsEnabled) {
      throw new ForbiddenException('COMMENTS_DISABLED_FOR_TARGET');
    }

    const currentUser = await this.resolveOptionalUser(authorization);
    if (!currentUser && !settings.allowGuestComments) {
      throw new UnauthorizedException('AUTH_REQUIRED_TO_COMMENT');
    }

    if (typeof body.body !== 'string' || body.body.trim().length < 2) {
      throw new BadRequestException('INVALID_COMMENT_BODY');
    }
    const cleanBody = body.body.trim();
    if (cleanBody.length > settings.maxBodyLength) {
      throw new BadRequestException('COMMENT_BODY_TOO_LONG');
    }

    let guestName: string | null = null;
    let guestEmail: string | null = null;
    if (!currentUser) {
      if (typeof body.guestName !== 'string' || body.guestName.trim().length < 2 || body.guestName.trim().length > 120) {
        throw new BadRequestException('INVALID_GUEST_NAME');
      }
      guestName = body.guestName.trim();
      if (body.guestEmail !== undefined && body.guestEmail !== null && body.guestEmail !== '') {
        if (typeof body.guestEmail !== 'string' || !EMAIL_RE.test(body.guestEmail.trim()) || body.guestEmail.length > 254) {
          throw new BadRequestException('INVALID_GUEST_EMAIL');
        }
        guestEmail = body.guestEmail.trim().toLowerCase();
      }
    }

    let parentId: string | null = null;
    let rootId: string | null = null;
    let depth = 0;
    let parentAuthorUserId: string | null = null;

    if (body.parentId !== undefined && body.parentId !== null && body.parentId !== '') {
      if (typeof body.parentId !== 'string') throw new BadRequestException('INVALID_PARENT_ID');
      const parent = await this.db.comment.findFirst({
        where: { id: body.parentId, targetType, targetId, deletedAt: null },
        select: { id: true, rootId: true, depth: true, status: true, authorUserId: true },
      });
      if (!parent || parent.status !== CommentStatus.APPROVED) {
        throw new NotFoundException('PARENT_COMMENT_NOT_FOUND');
      }
      if (parent.depth + 1 > settings.maxNestingDepth) {
        throw new BadRequestException('MAX_COMMENT_DEPTH_EXCEEDED');
      }
      parentId = parent.id;
      rootId = parent.rootId ?? parent.id;
      depth = parent.depth + 1;
      parentAuthorUserId = parent.authorUserId;
    }

    let rating: number | null = null;
    if (body.rating !== undefined && body.rating !== null) {
      if (!settings.allowRatings) {
        throw new BadRequestException('RATINGS_DISABLED_FOR_TARGET');
      }
      if (parentId !== null) {
        throw new BadRequestException('RATING_ONLY_ALLOWED_ON_ROOT_COMMENT');
      }
      const parsedRating = Number(body.rating);
      if (!Number.isSafeInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
        throw new BadRequestException('INVALID_COMMENT_RATING');
      }
      rating = parsedRating;
    }

    const spamCheck = evaluateCommentSpam(cleanBody, settings);
    const isOfficialReply = Boolean(currentUser?.isActiveStaff);

    let status: CommentStatus;
    if (spamCheck.isSpam && !isOfficialReply) {
      status = CommentStatus.SPAM;
    } else if (isOfficialReply) {
      status = CommentStatus.APPROVED;
    } else if (!settings.requireApproval) {
      status = CommentStatus.APPROVED;
    } else if (settings.autoApproveVerifiedUsers && currentUser?.phoneVerifiedAt) {
      status = CommentStatus.APPROVED;
    } else {
      status = CommentStatus.PENDING;
    }

    const clientIp = normalizeClientIp(ipAddress);
    const cleanUa = userAgent ? userAgent.slice(0, 512) : null;

    const created = await this.db.$transaction(async tx => {
      const comment = await tx.comment.create({
        data: {
          targetType,
          targetId,
          parentId,
          rootId,
          depth,
          authorUserId: currentUser?.id ?? null,
          guestName,
          guestEmail,
          body: cleanBody,
          rating,
          status,
          isOfficialReply,
          authorIp: clientIp,
          userAgent: cleanUa,
          moderationNote: spamCheck.isSpam ? `AUTO_FLAGGED:${spamCheck.reason}` : null,
        },
      });

      // Ensure root comments have rootId = id for uniform thread queries
      const finalComment =
        !parentId
          ? await tx.comment.update({ where: { id: comment.id }, data: { rootId: comment.id } })
          : comment;

      await tx.auditLog.create({
        data: {
          actorId: currentUser?.id ?? null,
          requestId: requestId ?? null,
          ipAddress: clientIp,
          userAgent: cleanUa,
          action: 'comment.created',
          resourceType: 'Comment',
          resourceId: finalComment.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { targetType, targetId, parentId, depth, status, rating, isOfficialReply },
        },
      });

      return finalComment;
    });

    if (
      this.notifications &&
      status === CommentStatus.APPROVED &&
      parentAuthorUserId &&
      parentAuthorUserId !== currentUser?.id
    ) {
      void this.notifications
        .sendToUser({
          userId: parentAuthorUserId,
          title: 'پاسخ جدید به دیدگاه شما',
          body: cleanBody.slice(0, 140),
          type: 'COMMENT_REPLY_RECEIVED',
          resourceType: 'Comment',
          resourceId: created.id,
          data: { targetType, targetId, commentId: created.id, parentId },
        })
        .catch(() => undefined);
    }

    return {
      id: created.id,
      targetType: created.targetType,
      targetId: created.targetId,
      parentId: created.parentId,
      rootId: created.rootId,
      depth: created.depth,
      body: created.body,
      rating: created.rating,
      status: created.status,
      isOfficialReply: created.isOfficialReply,
      awaitingApproval: created.status === CommentStatus.PENDING,
      createdAt: created.createdAt,
    };
  }

  // -------------------------------------------------------------------------
  // Author Self-Edit & Self-Delete (Authenticated)
  // -------------------------------------------------------------------------

  async updateOwnComment(actorId: string, commentId: string, raw: unknown, requestId?: string) {
    const body = asRecord(raw);
    if (typeof body.body !== 'string' || body.body.trim().length < 2) {
      throw new BadRequestException('INVALID_COMMENT_BODY');
    }

    const existing = await this.db.comment.findFirst({ where: { id: commentId, deletedAt: null } });
    if (!existing) throw new NotFoundException('COMMENT_NOT_FOUND');
    if (existing.authorUserId !== actorId) throw new ForbiddenException('NOT_COMMENT_AUTHOR');

    const settings = await this.getEffectiveSettings(existing.targetType);
    const cleanBody = body.body.trim();
    if (cleanBody.length > settings.maxBodyLength) {
      throw new BadRequestException('COMMENT_BODY_TOO_LONG');
    }

    const elapsedMs = Date.now() - existing.createdAt.getTime();
    if (settings.editWindowMinutes === 0 || elapsedMs > settings.editWindowMinutes * 60 * 1000) {
      throw new ForbiddenException('COMMENT_EDIT_WINDOW_EXPIRED');
    }

    const spamCheck = evaluateCommentSpam(cleanBody, settings);
    const nextStatus =
      spamCheck.isSpam && !existing.isOfficialReply
        ? CommentStatus.SPAM
        : existing.isOfficialReply || !settings.requireApproval
          ? CommentStatus.APPROVED
          : CommentStatus.PENDING;

    const updated = await this.db.$transaction(async tx => {
      const saved = await tx.comment.update({
        where: { id: existing.id },
        data: {
          body: cleanBody,
          status: nextStatus,
          editedAt: new Date(),
        },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'comment.edited_by_author',
          resourceType: 'Comment',
          resourceId: saved.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { body: existing.body, status: existing.status },
          newValues: { body: saved.body, status: saved.status },
        },
      });
      return saved;
    });

    return {
      id: updated.id,
      body: updated.body,
      status: updated.status,
      editedAt: updated.editedAt,
      awaitingApproval: updated.status === CommentStatus.PENDING,
    };
  }

  async deleteOwnComment(actorId: string, commentId: string, requestId?: string) {
    const existing = await this.db.comment.findFirst({ where: { id: commentId, deletedAt: null } });
    if (!existing) throw new NotFoundException('COMMENT_NOT_FOUND');
    if (existing.authorUserId !== actorId) throw new ForbiddenException('NOT_COMMENT_AUTHOR');

    const now = new Date();
    await this.db.$transaction(async tx => {
      await tx.comment.update({ where: { id: existing.id }, data: { deletedAt: now } });
      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'comment.deleted_by_author',
          resourceType: 'Comment',
          resourceId: existing.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
        },
      });
    });

    return { id: existing.id, deleted: true };
  }

  // -------------------------------------------------------------------------
  // Reactions (LIKE / DISLIKE toggle/switch) & Abuse Reporting
  // -------------------------------------------------------------------------

  async reactToComment(
    commentId: string,
    raw: unknown,
    authorization?: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    const body = asRecord(raw);
    if (body.type !== CommentReactionType.LIKE && body.type !== CommentReactionType.DISLIKE) {
      throw new BadRequestException('INVALID_REACTION_TYPE');
    }
    const type = body.type as CommentReactionType;

    const currentUser = await this.resolveOptionalUser(authorization);
    const voterKey = this.makeVoterKey(currentUser?.id ?? null, ipAddress, userAgent);

    return this.db.$transaction(async tx => {
      const comment = await tx.comment.findFirst({
        where: { id: commentId, status: CommentStatus.APPROVED, deletedAt: null },
        select: { id: true, likesCount: true, dislikesCount: true },
      });
      if (!comment) throw new NotFoundException('COMMENT_NOT_FOUND');

      const existing = await tx.commentReaction.findUnique({
        where: { commentId_voterKey: { commentId, voterKey } },
      });

      let myReaction: CommentReactionType | null = type;
      let likesDelta = 0;
      let dislikesDelta = 0;

      if (!existing) {
        await tx.commentReaction.create({
          data: { commentId, userId: currentUser?.id ?? null, voterKey, type },
        });
        if (type === CommentReactionType.LIKE) likesDelta = 1;
        else dislikesDelta = 1;
      } else if (existing.type === type) {
        // Toggle off
        await tx.commentReaction.delete({ where: { id: existing.id } });
        myReaction = null;
        if (type === CommentReactionType.LIKE) likesDelta = -1;
        else dislikesDelta = -1;
      } else {
        // Switch LIKE <-> DISLIKE
        await tx.commentReaction.update({ where: { id: existing.id }, data: { type } });
        if (type === CommentReactionType.LIKE) {
          likesDelta = 1;
          dislikesDelta = -1;
        } else {
          likesDelta = -1;
          dislikesDelta = 1;
        }
      }

      const updated = await tx.comment.update({
        where: { id: commentId },
        data: {
          likesCount: { increment: likesDelta },
          dislikesCount: { increment: dislikesDelta },
        },
        select: { id: true, likesCount: true, dislikesCount: true },
      });

      return {
        commentId: updated.id,
        likesCount: Math.max(0, updated.likesCount),
        dislikesCount: Math.max(0, updated.dislikesCount),
        myReaction,
      };
    });
  }

  async reportComment(
    commentId: string,
    raw: unknown,
    authorization?: string,
    ipAddress?: string,
    userAgent?: string,
    requestId?: string,
  ) {
    const body = asRecord(raw);
    if (typeof body.reason !== 'string' || body.reason.trim().length < 3 || body.reason.trim().length > 500) {
      throw new BadRequestException('INVALID_REPORT_REASON');
    }
    const reason = body.reason.trim();
    const currentUser = await this.resolveOptionalUser(authorization);
    const reporterKey = this.makeVoterKey(currentUser?.id ?? null, ipAddress, userAgent);
    const clientIp = normalizeClientIp(ipAddress);

    return this.db.$transaction(async tx => {
      const comment = await tx.comment.findFirst({
        where: { id: commentId, status: CommentStatus.APPROVED, deletedAt: null },
        select: { id: true },
      });
      if (!comment) throw new NotFoundException('COMMENT_NOT_FOUND');

      const existing = await tx.commentReport.findUnique({
        where: { commentId_reporterKey: { commentId, reporterKey } },
      });
      if (existing) throw new ConflictException('COMMENT_ALREADY_REPORTED');

      await tx.commentReport.create({
        data: {
          commentId,
          reporterUserId: currentUser?.id ?? null,
          reporterKey,
          reason,
          reporterIp: clientIp,
        },
      });

      const updated = await tx.comment.update({
        where: { id: commentId },
        data: { reportsCount: { increment: 1 } },
        select: { id: true, reportsCount: true },
      });

      await tx.auditLog.create({
        data: {
          actorId: currentUser?.id ?? null,
          requestId: requestId ?? null,
          ipAddress: clientIp,
          action: 'comment.reported',
          resourceType: 'Comment',
          resourceId: commentId,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { reason, reportsCount: updated.reportsCount },
        },
      });

      return { commentId: updated.id, reported: true, reportsCount: updated.reportsCount };
    });
  }

  // -------------------------------------------------------------------------
  // Admin Moderation Queue, Bulk Actions, Official Reply, Pin, Stats
  // -------------------------------------------------------------------------

  async listAdminComments(
    actorId: string,
    query: {
      status?: string;
      targetType?: string;
      targetId?: string;
      reportedOnly?: string;
      q?: string;
      page?: string;
      limit?: string;
    },
  ) {
    await this.requireModeratePermission(actorId);
    const page = Math.max(1, Math.min(1000, Number(query.page) || 1));
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));

    const where: Prisma.CommentWhereInput = { deletedAt: null };
    if (query.status && (MODERATE_STATUSES as readonly string[]).includes(query.status)) {
      where.status = query.status as CommentStatus;
    }
    if (query.targetType && (TARGET_TYPES as readonly string[]).includes(query.targetType.toUpperCase())) {
      where.targetType = query.targetType.toUpperCase() as CommentTargetType;
    }
    if (query.targetId?.trim()) {
      where.targetId = query.targetId.trim();
    }
    if (query.reportedOnly === 'true') {
      where.reportsCount = { gt: 0 };
    }
    if (query.q?.trim()) {
      const q = query.q.trim();
      where.OR = [
        { body: { contains: q, mode: 'insensitive' } },
        { guestName: { contains: q, mode: 'insensitive' } },
        { guestEmail: { contains: q, mode: 'insensitive' } },
        { authorIp: { contains: q } },
      ];
    }

    const [total, items] = await Promise.all([
      this.db.comment.count({ where }),
      this.db.comment.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          author: { select: { id: true, firstName: true, lastName: true, phone: true, email: true } },
          moderatedBy: { select: { id: true, firstName: true, lastName: true } },
          reports: { orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, reason: true, reporterIp: true, createdAt: true } },
        },
      }),
    ]);

    return {
      items,
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  async getAdminStats(actorId: string) {
    await this.requireModeratePermission(actorId);
    const [grouped, reportedCount] = await Promise.all([
      this.db.comment.groupBy({
        by: ['status'],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
      this.db.comment.count({ where: { deletedAt: null, reportsCount: { gt: 0 } } }),
    ]);

    const byStatus: Record<string, number> = {
      PENDING: 0,
      APPROVED: 0,
      REJECTED: 0,
      SPAM: 0,
      HIDDEN: 0,
    };
    let total = 0;
    for (const row of grouped) {
      byStatus[row.status] = row._count._all;
      total += row._count._all;
    }

    return { total, byStatus, reportedCount };
  }

  async moderateComment(actorId: string, commentId: string, raw: unknown, requestId?: string) {
    await this.requireModeratePermission(actorId);
    const body = asRecord(raw);
    if (typeof body.status !== 'string' || !(MODERATE_STATUSES as readonly string[]).includes(body.status)) {
      throw new BadRequestException('INVALID_COMMENT_STATUS');
    }
    const status = body.status as CommentStatus;
    const moderationNote =
      typeof body.moderationNote === 'string' && body.moderationNote.trim()
        ? body.moderationNote.trim().slice(0, 500)
        : null;
    const isPinned = body.isPinned !== undefined ? Boolean(body.isPinned) : undefined;

    const existing = await this.db.comment.findFirst({
      where: { id: commentId, deletedAt: null },
      include: { parent: { select: { authorUserId: true } } },
    });
    if (!existing) throw new NotFoundException('COMMENT_NOT_FOUND');

    const updated = await this.db.$transaction(async tx => {
      const saved = await tx.comment.update({
        where: { id: existing.id },
        data: {
          status,
          moderatedById: actorId,
          moderatedAt: new Date(),
          moderationNote,
          ...(isPinned !== undefined ? { isPinned } : {}),
        },
      });
      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'comment.moderated',
          resourceType: 'Comment',
          resourceId: saved.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          oldValues: { status: existing.status, isPinned: existing.isPinned },
          newValues: { status: saved.status, isPinned: saved.isPinned, moderationNote },
        },
      });
      return saved;
    });

    // Notify parent author when a reply transitions to APPROVED
    if (
      this.notifications &&
      existing.status !== CommentStatus.APPROVED &&
      status === CommentStatus.APPROVED &&
      existing.parent?.authorUserId &&
      existing.parent.authorUserId !== existing.authorUserId
    ) {
      void this.notifications
        .sendToUser({
          userId: existing.parent.authorUserId,
          title: 'پاسخ جدید به دیدگاه شما',
          body: existing.body.slice(0, 140),
          type: 'COMMENT_REPLY_RECEIVED',
          resourceType: 'Comment',
          resourceId: updated.id,
          data: { targetType: updated.targetType, targetId: updated.targetId, commentId: updated.id },
        })
        .catch(() => undefined);
    }

    return updated;
  }

  async bulkModerateComments(actorId: string, raw: unknown, requestId?: string) {
    await this.requireModeratePermission(actorId);
    const body = asRecord(raw);
    if (!Array.isArray(body.commentIds) || body.commentIds.length === 0 || body.commentIds.length > 200) {
      throw new BadRequestException('INVALID_COMMENT_IDS');
    }
    const commentIds = [...new Set(body.commentIds.filter((id): id is string => typeof id === 'string'))];
    if (commentIds.length === 0) throw new BadRequestException('INVALID_COMMENT_IDS');

    const action = typeof body.action === 'string' ? body.action.toUpperCase() : '';
    const allowedActions = ['APPROVE', 'REJECT', 'SPAM', 'HIDE', 'DELETE'];
    if (!allowedActions.includes(action)) throw new BadRequestException('INVALID_BULK_ACTION');

    const now = new Date();
    const result = await this.db.$transaction(async tx => {
      let count = 0;
      if (action === 'DELETE') {
        const res = await tx.comment.updateMany({
          where: { id: { in: commentIds }, deletedAt: null },
          data: { deletedAt: now, moderatedById: actorId, moderatedAt: now },
        });
        count = res.count;
      } else {
        const statusMap: Record<string, CommentStatus> = {
          APPROVE: CommentStatus.APPROVED,
          REJECT: CommentStatus.REJECTED,
          SPAM: CommentStatus.SPAM,
          HIDE: CommentStatus.HIDDEN,
        };
        const res = await tx.comment.updateMany({
          where: { id: { in: commentIds }, deletedAt: null },
          data: { status: statusMap[action], moderatedById: actorId, moderatedAt: now },
        });
        count = res.count;
      }

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          action: 'comments.bulk_moderated',
          resourceType: 'Comment',
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { action, requestedCount: commentIds.length, affectedCount: count },
        },
      });
      return count;
    });

    return { action, affectedCount: result };
  }

  async replyAsAdmin(actorId: string, parentCommentId: string, raw: unknown, ipAddress?: string, requestId?: string) {
    await this.requireModeratePermission(actorId);
    const body = asRecord(raw);
    if (typeof body.body !== 'string' || body.body.trim().length < 2) {
      throw new BadRequestException('INVALID_COMMENT_BODY');
    }

    const parent = await this.db.comment.findFirst({ where: { id: parentCommentId, deletedAt: null } });
    if (!parent) throw new NotFoundException('PARENT_COMMENT_NOT_FOUND');

    const settings = await this.getEffectiveSettings(parent.targetType);
    const cleanBody = body.body.trim();
    if (cleanBody.length > settings.maxBodyLength) {
      throw new BadRequestException('COMMENT_BODY_TOO_LONG');
    }
    if (parent.depth + 1 > settings.maxNestingDepth) {
      throw new BadRequestException('MAX_COMMENT_DEPTH_EXCEEDED');
    }

    const clientIp = normalizeClientIp(ipAddress);
    const created = await this.db.$transaction(async tx => {
      // Auto-approve parent if requested and still pending
      if (body.approveParent === true && parent.status === CommentStatus.PENDING) {
        await tx.comment.update({
          where: { id: parent.id },
          data: { status: CommentStatus.APPROVED, moderatedById: actorId, moderatedAt: new Date() },
        });
      }

      const reply = await tx.comment.create({
        data: {
          targetType: parent.targetType,
          targetId: parent.targetId,
          parentId: parent.id,
          rootId: parent.rootId ?? parent.id,
          depth: parent.depth + 1,
          authorUserId: actorId,
          body: cleanBody,
          status: CommentStatus.APPROVED,
          isOfficialReply: true,
          authorIp: clientIp,
          moderatedById: actorId,
          moderatedAt: new Date(),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          requestId: requestId ?? null,
          ipAddress: clientIp,
          action: 'comment.admin_replied',
          resourceType: 'Comment',
          resourceId: reply.id,
          source: AuditSource.API,
          status: AuditStatus.SUCCESS,
          newValues: { parentId: parent.id, targetType: parent.targetType, targetId: parent.targetId },
        },
      });
      return reply;
    });

    if (this.notifications && parent.authorUserId && parent.authorUserId !== actorId) {
      void this.notifications
        .sendToUser({
          userId: parent.authorUserId,
          title: 'پاسخ رسمی تیم پشتیبانی به دیدگاه شما',
          body: cleanBody.slice(0, 140),
          type: 'COMMENT_OFFICIAL_REPLY',
          resourceType: 'Comment',
          resourceId: created.id,
          data: { targetType: created.targetType, targetId: created.targetId, commentId: created.id },
        })
        .catch(() => undefined);
    }

    return created;
  }

  async togglePin(actorId: string, commentId: string, raw: unknown, requestId?: string) {
    await this.requireModeratePermission(actorId);
    const body = asRecord(raw);
    if (typeof body.isPinned !== 'boolean') throw new BadRequestException('INVALID_IS_PINNED');

    const existing = await this.db.comment.findFirst({ where: { id: commentId, deletedAt: null } });
    if (!existing) throw new NotFoundException('COMMENT_NOT_FOUND');

    const updated = await this.db.comment.update({
      where: { id: existing.id },
      data: { isPinned: body.isPinned },
    });

    await this.db.auditLog.create({
      data: {
        actorId,
        requestId: requestId ?? null,
        action: body.isPinned ? 'comment.pinned' : 'comment.unpinned',
        resourceType: 'Comment',
        resourceId: existing.id,
        source: AuditSource.API,
        status: AuditStatus.SUCCESS,
      },
    });

    return { id: updated.id, isPinned: updated.isPinned };
  }

  async deleteAdminComment(actorId: string, commentId: string, requestId?: string) {
    await this.requireModeratePermission(actorId);
    const existing = await this.db.comment.findFirst({ where: { id: commentId, deletedAt: null } });
    if (!existing) throw new NotFoundException('COMMENT_NOT_FOUND');

    await this.db.comment.update({
      where: { id: existing.id },
      data: { deletedAt: new Date(), moderatedById: actorId, moderatedAt: new Date() },
    });

    await this.db.auditLog.create({
      data: {
        actorId,
        requestId: requestId ?? null,
        action: 'comment.deleted_by_admin',
        resourceType: 'Comment',
        resourceId: existing.id,
        source: AuditSource.API,
        status: AuditStatus.SUCCESS,
      },
    });

    return { id: existing.id, deleted: true };
  }

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------

  private async requireModeratePermission(actorId: string) {
    await this.access.requireSystemPermission(actorId, 'public-content.manage');
  }

  private parseTargetType(raw: unknown): CommentTargetType {
    if (typeof raw !== 'string') throw new BadRequestException('INVALID_COMMENT_TARGET_TYPE');
    const upper = raw.trim().toUpperCase();
    if (!(TARGET_TYPES as readonly string[]).includes(upper)) {
      throw new BadRequestException('INVALID_COMMENT_TARGET_TYPE');
    }
    return upper as CommentTargetType;
  }

  private parseTargetId(raw: unknown): string {
    if (typeof raw !== 'string') throw new BadRequestException('INVALID_COMMENT_TARGET_ID');
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 160) {
      throw new BadRequestException('INVALID_COMMENT_TARGET_ID');
    }
    return trimmed;
  }

  private async resolveOptionalUser(authorization?: string): Promise<OptionalAuthUser | null> {
    const token = authorization?.match(/^Bearer ([A-Za-z0-9_-]{43,128})$/)?.[1];
    if (!token) return null;
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const now = new Date();
    const session = await this.db.userSession.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            staffMember: { select: { isActive: true, deletedAt: true, terminatedAt: true } },
          },
        },
      },
    });
    if (!session || session.revokedAt || session.expiresAt <= now || !session.user.isActive || session.user.deletedAt) {
      return null;
    }
    const staff = session.user.staffMember;
    return {
      id: session.user.id,
      firstName: session.user.firstName,
      lastName: session.user.lastName,
      phone: session.user.phone,
      phoneVerifiedAt: session.user.phoneVerifiedAt,
      isActiveStaff: Boolean(staff?.isActive && !staff.deletedAt && !staff.terminatedAt),
    };
  }

  private makeVoterKey(userId: string | null, ipAddress?: string, userAgent?: string): string {
    if (userId) return `user:${userId}`;
    const ip = normalizeClientIp(ipAddress) ?? 'unknown';
    const ua = (userAgent ?? '').slice(0, 120);
    const hash = createHash('sha256').update(`${ip}|${ua}`).digest('hex').slice(0, 32);
    return `guest:${hash}`;
  }

  private serializeSettings(row: {
    scopeKey: string;
    commentsEnabled: boolean;
    requireApproval: boolean;
    autoApproveVerifiedUsers: boolean;
    allowGuestComments: boolean;
    allowRatings: boolean;
    maxNestingDepth: number;
    maxBodyLength: number;
    maxLinksAllowed: number;
    editWindowMinutes: number;
    blockedWords: Prisma.JsonValue;
  }): EffectiveCommentSettings {
    return {
      scopeKey: row.scopeKey,
      commentsEnabled: row.commentsEnabled,
      requireApproval: row.requireApproval,
      autoApproveVerifiedUsers: row.autoApproveVerifiedUsers,
      allowGuestComments: row.allowGuestComments,
      allowRatings: row.allowRatings,
      maxNestingDepth: row.maxNestingDepth,
      maxBodyLength: row.maxBodyLength,
      maxLinksAllowed: row.maxLinksAllowed,
      editWindowMinutes: row.editWindowMinutes,
      blockedWords: Array.isArray(row.blockedWords) ? (row.blockedWords as string[]) : [],
    };
  }
}
