import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { diskStorage } from 'multer';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { SessionGuard } from '../identity/session.guard.js';
import { StorageService, UploadedFilePayload } from './storage.service.js';

const MAX_UPLOAD_MB = Math.max(1, Number(process.env.STORAGE_MAX_UPLOAD_MB ?? 200) || 200);
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
export const UPLOAD_TEMP_DIR = path.resolve(process.cwd(), 'storage', 'tmp', 'uploads');

function createSecureDiskStorage() {
  return diskStorage({
    destination: (_req, _file, cb) => {
      try {
        mkdirSync(UPLOAD_TEMP_DIR, { recursive: true });
        cb(null, UPLOAD_TEMP_DIR);
      } catch (err) {
        cb(err as Error, UPLOAD_TEMP_DIR);
      }
    },
    filename: (_req, _file, cb) => {
      // Never trust client filename on disk; always use random UUID
      cb(null, `${randomUUID()}.upload`);
    },
  });
}

@Controller('admin/storage/backends')
@UseGuards(SessionGuard)
export class AdminStorageBackendsController {
  constructor(private readonly storage: StorageService) {}

  @Get()
  list(@Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.storage.listBackends(req.authUser.id);
  }

  @Post()
  create(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.storage.createBackend(req.authUser.id, body, req.requestId);
  }

  @Patch(':backendId')
  update(
    @Param('backendId', ParseUUIDPipe) backendId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.storage.updateBackend(req.authUser.id, backendId, body, req.requestId);
  }

  @Delete(':backendId')
  remove(@Param('backendId', ParseUUIDPipe) backendId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.storage.deleteBackend(req.authUser.id, backendId, req.requestId);
  }

  @Post(':backendId/test')
  @HttpCode(200)
  test(@Param('backendId', ParseUUIDPipe) backendId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.storage.testBackendConnection(req.authUser.id, backendId);
  }
}

@Controller('admin/storage/routing-rules')
@UseGuards(SessionGuard)
export class AdminStorageRoutingRulesController {
  constructor(private readonly storage: StorageService) {}

  @Get()
  list(@Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.storage.listRoutingRules(req.authUser.id);
  }

  @Put(':category')
  upsert(
    @Param('category') category: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.storage.upsertRoutingRule(req.authUser.id, category, body, req.requestId);
  }
}

@Controller('admin/storage/assets')
@UseGuards(SessionGuard)
export class AdminStorageAssetsController {
  constructor(private readonly storage: StorageService) {}

  @Get()
  list(
    @Query() query: { category?: string; mediaKind?: string; companyId?: string; page?: string; limit?: string },
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.storage.listAdminAssets(req.authUser.id, query);
  }

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: createSecureDiskStorage(),
      limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    }),
  )
  upload(
    @UploadedFile() file: UploadedFilePayload | undefined,
    @Body() body: Record<string, unknown>,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.storage.uploadAsset(req.authUser.id, file, body ?? {}, req.requestId);
  }

  @Post(':assetId/sync')
  @HttpCode(200)
  sync(
    @Param('assetId', ParseUUIDPipe) assetId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.storage.syncAssetReplicas(req.authUser.id, assetId, body, req.requestId);
  }

  @Delete(':assetId')
  archive(
    @Param('assetId', ParseUUIDPipe) assetId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.storage.archiveAsset(req.authUser.id, assetId, body, req.requestId);
  }
}

@Controller('storage/assets')
@UseGuards(SessionGuard)
export class StorageAssetsController {
  constructor(private readonly storage: StorageService) {}

  @Get('upload-limits')
  getUploadLimits() {
    return this.storage.getPublicUploadLimits();
  }

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: createSecureDiskStorage(),
      limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    }),
  )
  upload(
    @UploadedFile() file: UploadedFilePayload | undefined,
    @Body() body: Record<string, unknown>,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.storage.uploadAsset(req.authUser.id, file, body ?? {}, req.requestId);
  }

  @Get(':assetId/download')
  async download(
    @Param('assetId', ParseUUIDPipe) assetId: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const file = await this.storage.downloadAssetStream(req.authUser.id, assetId);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.fileName)}"`);
    if (file.contentLength !== null) res.setHeader('Content-Length', String(file.contentLength));
    res.setHeader('X-Content-Hash', file.sha256);
    res.setHeader('X-Storage-Backend', file.servedFromBackendCode);
    res.setHeader('Cache-Control', file.visibility === 'PUBLIC' ? 'public, max-age=31536000, immutable' : 'no-store');
    return new StreamableFile(file.stream);
  }
}

@Controller('companies/:companyId/assets')
@UseGuards(SessionGuard)
export class CompanyAssetsController {
  constructor(private readonly storage: StorageService) {}

  @Get()
  list(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query() query: { category?: string; mediaKind?: string; page?: string; limit?: string },
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.storage.listCompanyAssets(req.authUser.id, companyId, query);
  }
}

@Controller('public/media')
export class PublicMediaController {
  constructor(private readonly storage: StorageService) {}

  @Get(':assetId')
  async servePublic(
    @Param('assetId', ParseUUIDPipe) assetId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const file = await this.storage.downloadAssetStream(null, assetId);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(file.fileName)}"`);
    if (file.contentLength !== null) res.setHeader('Content-Length', String(file.contentLength));
    res.setHeader('X-Content-Hash', file.sha256);
    res.setHeader('X-Storage-Backend', file.servedFromBackendCode);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return new StreamableFile(file.stream);
  }
}
