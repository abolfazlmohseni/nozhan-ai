import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { RateLimit, RateLimitGuard } from '../../common/http/rate-limit.guard.js';
import { SessionGuard } from '../identity/session.guard.js';
import { CrmService } from './crm.service.js';

@Controller('public')
export class PublicCrmController {
  constructor(private readonly crm: CrmService) {}
  @Post('quotes')
  @UseGuards(RateLimitGuard)
  @RateLimit({ keyPrefix: 'public-quotes', limit: 5, windowMs: 60_000 })
  createQuote(@Body() body: unknown) { return this.crm.createQuote(body); }
}

@Controller('admin/quote-requests')
@UseGuards(SessionGuard)
export class AdminQuoteRequestsController {
  constructor(private readonly crm: CrmService) {}
  @Get() list(@Query() query: { page?: string; limit?: string; status?: string; q?: string }, @Req() req: Request & { authUser: { id: string } }) { return this.crm.listQuoteRequests(req.authUser.id, query); }
  @Get(':id') get(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request & { authUser: { id: string } }) { return this.crm.getQuoteRequest(req.authUser.id, id); }
  @Patch(':id/status') updateStatus(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown, @Req() req: Request & { authUser: { id: string } }) { return this.crm.updateQuoteRequestStatus(req.authUser.id, id, body); }
}
