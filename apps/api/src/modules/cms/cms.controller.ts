import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { SessionGuard } from '../identity/session.guard.js';
import { CmsService } from './cms.service.js';

@Controller('public')
export class PublicCmsController {
  constructor(private readonly cms: CmsService) {}

  @Get('article-categories')
  listCategories() {
    return this.cms.listPublicCategories();
  }

  @Get('articles')
  listArticles(@Query() query: { categorySlug?: string; tag?: string; q?: string; page?: string; limit?: string }) {
    return this.cms.listPublicArticles(query);
  }

  @Get('articles/:slug')
  getArticle(@Param('slug') slug: string) {
    return this.cms.getPublicArticleBySlug(slug);
  }
}

@Controller('admin')
@UseGuards(SessionGuard)
export class AdminCmsController {
  constructor(private readonly cms: CmsService) {}

  @Get('article-categories')
  listCategories(@Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.cms.listAdminCategories(req.authUser.id);
  }

  @Post('article-categories')
  createCategory(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.cms.createCategory(req.authUser.id, body);
  }

  @Get('articles')
  listArticles(
    @Query() query: { status?: string; categoryId?: string },
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.cms.listAdminArticles(req.authUser.id, query);
  }

  @Post('articles')
  createArticle(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.cms.createArticle(req.authUser.id, body);
  }

  @Patch('articles/:articleId')
  updateArticle(
    @Param('articleId', ParseUUIDPipe) articleId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.cms.updateArticle(req.authUser.id, articleId, body);
  }

  @Post('articles/:articleId/publish')
  @HttpCode(200)
  publishArticle(
    @Param('articleId', ParseUUIDPipe) articleId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.cms.publishArticle(req.authUser.id, articleId);
  }

  @Delete('articles/:articleId')
  removeArticle(
    @Param('articleId', ParseUUIDPipe) articleId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.cms.removeArticle(req.authUser.id, articleId);
  }
}
