import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { RateLimit, RateLimitGuard } from '../../common/http/rate-limit.guard.js';
import { SessionGuard } from '../identity/session.guard.js';
import { CommentsService } from './comments.service.js';

@Controller('public/comments')
export class PublicCommentsController {
  constructor(private readonly comments: CommentsService) {}

  @Get('settings/:targetType')
  getSettings(@Param('targetType') targetType: string) {
    return this.comments.getPublicSettings(targetType);
  }

  @Get(':targetType/:targetId')
  list(
    @Param('targetType') targetType: string,
    @Param('targetId') targetId: string,
    @Query() query: { page?: string; limit?: string; sort?: string },
    @Headers('authorization') authorization: string | undefined,
    @Req() req: RequestWithId,
  ) {
    return this.comments.listPublicComments(
      targetType,
      targetId,
      query,
      authorization,
      req.ip,
      req.get('user-agent'),
    );
  }

  @Post()
  @UseGuards(RateLimitGuard)
  @RateLimit({ keyPrefix: 'public-comment-create', limit: 15, windowMs: 600_000 })
  create(
    @Body() body: unknown,
    @Headers('authorization') authorization: string | undefined,
    @Req() req: RequestWithId,
  ) {
    return this.comments.createComment(
      body,
      authorization,
      req.ip,
      req.get('user-agent'),
      req.requestId,
    );
  }

  @Post(':commentId/react')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  @RateLimit({ keyPrefix: 'public-comment-react', limit: 60, windowMs: 600_000 })
  react(
    @Param('commentId', ParseUUIDPipe) commentId: string,
    @Body() body: unknown,
    @Headers('authorization') authorization: string | undefined,
    @Req() req: RequestWithId,
  ) {
    return this.comments.reactToComment(
      commentId,
      body,
      authorization,
      req.ip,
      req.get('user-agent'),
    );
  }

  @Post(':commentId/report')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  @RateLimit({ keyPrefix: 'public-comment-report', limit: 10, windowMs: 600_000 })
  report(
    @Param('commentId', ParseUUIDPipe) commentId: string,
    @Body() body: unknown,
    @Headers('authorization') authorization: string | undefined,
    @Req() req: RequestWithId,
  ) {
    return this.comments.reportComment(
      commentId,
      body,
      authorization,
      req.ip,
      req.get('user-agent'),
      req.requestId,
    );
  }
}

@Controller('comments')
@UseGuards(SessionGuard)
export class UserCommentsController {
  constructor(private readonly comments: CommentsService) {}

  @Patch(':commentId')
  updateOwn(
    @Param('commentId', ParseUUIDPipe) commentId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.comments.updateOwnComment(req.authUser.id, commentId, body, req.requestId);
  }

  @Delete(':commentId')
  deleteOwn(
    @Param('commentId', ParseUUIDPipe) commentId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.comments.deleteOwnComment(req.authUser.id, commentId, req.requestId);
  }
}

@Controller('admin/comments')
@UseGuards(SessionGuard)
export class AdminCommentsController {
  constructor(private readonly comments: CommentsService) {}

  @Get('settings')
  listSettings(@Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.comments.listAdminSettings(req.authUser.id);
  }

  @Put('settings/:scopeKey')
  upsertSettings(
    @Param('scopeKey') scopeKey: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.comments.upsertAdminSettings(req.authUser.id, scopeKey, body, req.requestId);
  }

  @Get('stats')
  stats(@Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.comments.getAdminStats(req.authUser.id);
  }

  @Get()
  list(
    @Query()
    query: {
      status?: string;
      targetType?: string;
      targetId?: string;
      reportedOnly?: string;
      q?: string;
      page?: string;
      limit?: string;
    },
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.comments.listAdminComments(req.authUser.id, query);
  }

  @Post('bulk-moderate')
  @HttpCode(200)
  bulkModerate(
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.comments.bulkModerateComments(req.authUser.id, body, req.requestId);
  }

  @Patch(':commentId/moderate')
  moderate(
    @Param('commentId', ParseUUIDPipe) commentId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.comments.moderateComment(req.authUser.id, commentId, body, req.requestId);
  }

  @Post(':commentId/reply')
  replyAsAdmin(
    @Param('commentId', ParseUUIDPipe) commentId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.comments.replyAsAdmin(req.authUser.id, commentId, body, req.ip, req.requestId);
  }

  @Patch(':commentId/pin')
  togglePin(
    @Param('commentId', ParseUUIDPipe) commentId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.comments.togglePin(req.authUser.id, commentId, body, req.requestId);
  }

  @Delete(':commentId')
  remove(
    @Param('commentId', ParseUUIDPipe) commentId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.comments.deleteAdminComment(req.authUser.id, commentId, req.requestId);
  }
}
