import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { AuthService } from './auth.service.js';
import { SessionGuard } from './session.guard.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function stringField(body: unknown, key: string): string {
  if (!body || typeof body !== 'object') throw new BadRequestException('INVALID_REQUEST');
  const value = (body as Record<string, unknown>)[key];
  if (typeof value !== 'string' || value.length > 100) throw new BadRequestException('INVALID_REQUEST');
  return value;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('otp/request')
  @HttpCode(202)
  requestOtp(@Body() body: unknown, @Req() req: RequestWithId) {
    return this.auth.requestOtp(stringField(body, 'phone'), req);
  }

  @Post('otp/verify')
  @HttpCode(200)
  verifyOtp(@Body() body: unknown, @Req() req: RequestWithId) {
    return this.auth.verifyOtp(
      stringField(body, 'phone'),
      stringField(body, 'code'),
      req,
    );
  }

  @Get('me')
  @UseGuards(SessionGuard)
  me(@Req() req: RequestWithId & { authUser: { id: string }; authSessionId?: string }) {
    return this.auth.getProfile(req.authUser.id, req.authSessionId);
  }

  @Patch('me')
  @UseGuards(SessionGuard)
  updateMe(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string }; authSessionId?: string }) {
    return this.auth.updateProfile(req.authUser.id, body, req, req.authSessionId);
  }

  @Get('permissions')
  @UseGuards(SessionGuard)
  permissionCatalog(@Req() req: RequestWithId & { authUser: { id: string } }) { return this.auth.getPermissionCatalog(req.authUser.id); }

  @Get('sessions')
  @UseGuards(SessionGuard)
  sessions(@Req() req: RequestWithId & { authUser: { id: string }; authSessionId?: string }) {
    return this.auth.listSessions(req.authUser.id, req.authSessionId);
  }

  @Post('sessions/:sessionId/revoke')
  @HttpCode(200)
  @UseGuards(SessionGuard)
  revokeSession(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string }; authSessionId?: string },
  ) {
    const reason = body && typeof body === 'object' && !Array.isArray(body) && typeof (body as Record<string, unknown>).reason === 'string'
      ? (body as Record<string, unknown>).reason as string
      : undefined;
    return this.auth.revokeSession(req.authUser.id, sessionId, reason, req, req.authSessionId);
  }

  @Post('context/switch')
  @UseGuards(SessionGuard)
  switchContext(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string }; authSessionId?: string }) {
    if (!body || typeof body !== 'object' || Array.isArray(body) || typeof req.authSessionId !== 'string') throw new BadRequestException('INVALID_ACTIVE_CONTEXT');
    const data = body as Record<string, unknown>;
    if (
      (data.companyId !== null && (typeof data.companyId !== 'string' || !UUID_RE.test(data.companyId))) ||
      (data.projectId !== null && (typeof data.projectId !== 'string' || !UUID_RE.test(data.projectId)))
    ) throw new BadRequestException('INVALID_ACTIVE_CONTEXT');
    return this.auth.switchContext(req.authUser.id, req.authSessionId, data.companyId as string | null, data.projectId as string | null);
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(SessionGuard)
  logout(@Headers('authorization') authorization?: string) {
    return this.auth.logout(authorization);
  }
}
