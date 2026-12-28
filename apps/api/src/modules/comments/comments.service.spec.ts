import { describe, expect, it, vi } from 'vitest';
import { CommentReactionType, CommentStatus, CommentTargetType } from '../../generated/prisma/enums.js';
import { buildCommentTree, CommentsService, DEFAULT_COMMENT_SETTINGS, evaluateCommentSpam } from './comments.service.js';

describe('CommentsService helpers', () => {
  it('builds a multi-level nested comment tree accurately', () => {
    const now = new Date();
    const base = {
      targetType: CommentTargetType.ARTICLE,
      targetId: 'article-1',
      author: { userId: null, displayName: 'کاربر', isVerifiedUser: false, isOfficialStaff: false },
      rating: null,
      status: CommentStatus.APPROVED,
      isPinned: false,
      isOfficialReply: false,
      likesCount: 0,
      dislikesCount: 0,
      myReaction: null,
      canEdit: false,
      canDelete: false,
      editedAt: null,
      createdAt: now,
    };

    const tree = buildCommentTree([
      { ...base, id: 'c1', parentId: null, rootId: 'c1', depth: 0, body: 'سطح اول' },
      { ...base, id: 'c2', parentId: 'c1', rootId: 'c1', depth: 1, body: 'سطح دوم' },
      { ...base, id: 'c3', parentId: 'c2', rootId: 'c1', depth: 2, body: 'سطح سوم' },
    ]);

    expect(tree).toHaveLength(1);
    expect(tree[0].id).toBe('c1');
    expect(tree[0].replies).toHaveLength(1);
    expect(tree[0].replies[0].id).toBe('c2');
    expect(tree[0].replies[0].replies).toHaveLength(1);
    expect(tree[0].replies[0].replies[0].id).toBe('c3');
  });

  it('detects spam by link count and blocked words', () => {
    expect(
      evaluateCommentSpam('لینک ۱ https://a.com و لینک ۲ https://b.com', { maxLinksAllowed: 1, blockedWords: [] }).isSpam,
    ).toBe(true);

    expect(
      evaluateCommentSpam('متن حاوی کلمه ممنوعه تبلیغاتی', { maxLinksAllowed: 2, blockedWords: ['ممنوعه'] }).isSpam,
    ).toBe(true);

    expect(
      evaluateCommentSpam('مقاله بسیار عالی و کاربردی بود، ممنون!', { maxLinksAllowed: 2, blockedWords: ['ممنوعه'] }).isSpam,
    ).toBe(false);
  });
});

describe('CommentsService workflows', () => {
  function createMockDb(settingsOverride?: Partial<typeof DEFAULT_COMMENT_SETTINGS>) {
    const settingsRow = settingsOverride
      ? { ...DEFAULT_COMMENT_SETTINGS, ...settingsOverride, scopeKey: 'PORTFOLIO' }
      : null;

    const tx = {
      comment: {
        create: vi.fn().mockImplementation(async ({ data }) => ({
          id: '11111111-1111-4111-8111-111111111111',
          ...data,
          createdAt: new Date(),
        })),
        update: vi.fn().mockImplementation(async ({ data }) => ({
          id: '11111111-1111-4111-8111-111111111111',
          targetType: CommentTargetType.PORTFOLIO,
          targetId: 'shop-demo',
          parentId: null,
          rootId: '11111111-1111-4111-8111-111111111111',
          depth: 0,
          body: 'نمونه کار فوق‌العاده بود!',
          rating: 5,
          status: settingsRow?.requireApproval === false ? CommentStatus.APPROVED : CommentStatus.PENDING,
          isOfficialReply: false,
          createdAt: new Date(),
          ...data,
        })),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };

    return {
      tx,
      db: {
        commentSettings: {
          findMany: vi.fn().mockResolvedValue(settingsRow ? [settingsRow] : []),
        },
        comment: {
          findFirst: vi.fn(),
        },
        userSession: {
          findUnique: vi.fn().mockResolvedValue(null),
        },
        $transaction: vi.fn().mockImplementation(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
      },
    };
  }

  it('queues guest comment as PENDING when requireApproval is true (default)', async () => {
    const { db } = createMockDb({ requireApproval: true, allowGuestComments: true, allowRatings: true });
    const service = new CommentsService(db as never, {} as never);

    const res = await service.createComment(
      {
        targetType: 'PORTFOLIO',
        targetId: 'shop-demo',
        guestName: 'سارا محمدی',
        guestEmail: 'sara@example.ir',
        body: 'نمونه کار فوق‌العاده بود!',
        rating: 5,
      },
      undefined,
      '5.22.0.1',
      'Chrome',
      'req-1',
    );

    expect(res.status).toBe(CommentStatus.PENDING);
    expect(res.awaitingApproval).toBe(true);
    expect(res.rating).toBe(5);
  });

  it('publishes comment immediately as APPROVED when requireApproval is false', async () => {
    const { db } = createMockDb({ requireApproval: false, allowGuestComments: true });
    const service = new CommentsService(db as never, {} as never);

    const res = await service.createComment(
      {
        targetType: 'PORTFOLIO',
        targetId: 'shop-demo',
        guestName: 'امیر',
        body: 'طراحی خیلی تمیزی داره!',
      },
      undefined,
      '5.22.0.1',
    );

    expect(res.status).toBe(CommentStatus.APPROVED);
    expect(res.awaitingApproval).toBe(false);
  });

  it('enforces maxNestingDepth on deeply nested replies', async () => {
    const { db } = createMockDb({ maxNestingDepth: 2 });
    db.comment.findFirst.mockResolvedValue({
      id: '22222222-2222-4222-8222-222222222222',
      rootId: '11111111-1111-4111-8111-111111111111',
      depth: 2,
      status: CommentStatus.APPROVED,
      authorUserId: null,
    });
    const service = new CommentsService(db as never, {} as never);

    await expect(
      service.createComment({
        targetType: 'PORTFOLIO',
        targetId: 'shop-demo',
        parentId: '22222222-2222-4222-8222-222222222222',
        guestName: 'رضا',
        body: 'پاسخ سطح سوم',
      }),
    ).rejects.toThrow('MAX_COMMENT_DEPTH_EXCEEDED');
  });

  it('toggles LIKE reaction atomically', async () => {
    const commentId = '11111111-1111-4111-8111-111111111111';
    const tx = {
      comment: {
        findFirst: vi.fn().mockResolvedValue({ id: commentId, likesCount: 1, dislikesCount: 0 }),
        update: vi.fn().mockResolvedValue({ id: commentId, likesCount: 0, dislikesCount: 0 }),
      },
      commentReaction: {
        findUnique: vi.fn().mockResolvedValue({ id: 'r1', type: CommentReactionType.LIKE }),
        delete: vi.fn().mockResolvedValue({}),
      },
    };
    const db = {
      userSession: { findUnique: vi.fn().mockResolvedValue(null) },
      $transaction: vi.fn().mockImplementation(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
    };
    const service = new CommentsService(db as never, {} as never);

    const res = await service.reactToComment(commentId, { type: 'LIKE' }, undefined, '5.22.0.1', 'Chrome');
    expect(res.myReaction).toBeNull();
    expect(res.likesCount).toBe(0);
    expect(tx.commentReaction.delete).toHaveBeenCalledTimes(1);
  });
});
