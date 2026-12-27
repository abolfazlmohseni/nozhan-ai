import { Body, Controller, Get, Param, Put, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { SessionGuard } from '../identity/session.guard.js';
import { PublicSiteService } from './public-site.service.js';

@Controller('public')
export class PublicSiteController {
  constructor(private readonly site: PublicSiteService) {}

  @Get('site')
  getSite() { return this.site.getSite(); }

  @Get('content/:key')
  getContent(@Param('key') key: string) { return this.site.getContent(key); }

  @Get('pages/:pageKey/settings')
  getPageSettings(@Param('pageKey') pageKey: string) { return this.site.getPublicPageSettings(pageKey); }

  @Get('portfolio/:slug')
  getPortfolio(@Param('slug') slug: string) { return this.site.getItem('portfolio', slug); }

  @Get('templates/:slug')
  getTemplate(@Param('slug') slug: string) { return this.site.getItem('templates', slug); }
}

@Controller('admin/public-content')
@UseGuards(SessionGuard)
export class PublicContentAdminController {
  constructor(private readonly site: PublicSiteService) {}


  @Get()
  async list(@Req() req: Request & { authUser: { id: string } }) {
    await this.site.assertCanManage(req.authUser.id);
    return this.site.getAdminContent();
  }

  @Get(':key')
  async get(@Param('key') key: string, @Req() req: Request & { authUser: { id: string } }) {
    await this.site.assertCanManage(req.authUser.id);
    return this.site.getAdminContentByKey(key);
  }

  @Put(':key')
  async save(@Param('key') key: string, @Body() body: unknown, @Req() req: Request & { authUser: { id: string } }) {
    await this.site.assertCanManage(req.authUser.id);
    return this.site.saveContent(key, body, req.authUser.id);
  }
}

@Controller('admin/page-settings')
@UseGuards(SessionGuard)
export class PageSettingsAdminController {
  constructor(private readonly site: PublicSiteService) {}

  @Get()
  list(@Req() req: Request & { authUser: { id: string } }) {
    return this.site.listAdminPageSettings(req.authUser.id);
  }

  @Get(':pageKey')
  get(@Param('pageKey') pageKey: string, @Req() req: Request & { authUser: { id: string } }) {
    return this.site.getAdminPageSettings(pageKey, req.authUser.id);
  }

  @Put(':pageKey')
  save(@Param('pageKey') pageKey: string, @Body() body: unknown, @Req() req: Request & { authUser: { id: string } }) {
    return this.site.savePageSettings(pageKey, body, req.authUser.id);
  }
}
