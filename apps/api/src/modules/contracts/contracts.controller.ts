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
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import type { RequestWithId } from '../../common/http/request-id.middleware.js';
import { RequireIranIp } from '../../common/security/iran-ip.guard.js';
import { SessionGuard } from '../identity/session.guard.js';
import { ContractTemplatesService } from './contracts.service.js';
import { ContractSettingsService } from './contract-settings.service.js';

@Controller('admin/contracts/plans/:planId/templates')
@UseGuards(SessionGuard)
export class AdminContractTemplatesController {
  constructor(private readonly contracts: ContractTemplatesService) {}
  @Get() list(@Param('planId', ParseUUIDPipe) planId: string, @Req() req: RequestWithId & { authUser: { id: string } }) { return this.contracts.list(req.authUser.id, planId); }
  @Post() create(@Param('planId', ParseUUIDPipe) planId: string, @Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) { return this.contracts.create(req.authUser.id, planId, body); }
  @Patch(':versionId') update(@Param('planId', ParseUUIDPipe) planId: string, @Param('versionId', ParseUUIDPipe) versionId: string, @Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) { return this.contracts.update(req.authUser.id, planId, versionId, body); }
  @Post(':versionId/publish') publish(@Param('planId', ParseUUIDPipe) planId: string, @Param('versionId', ParseUUIDPipe) versionId: string, @Req() req: RequestWithId & { authUser: { id: string } }) { return this.contracts.publish(req.authUser.id, planId, versionId); }
}

@Controller('admin/contracts')
@UseGuards(SessionGuard)
export class AdminContractsController {
  constructor(private readonly contracts: ContractTemplatesService) {}

  @Get()
  list(
    @Query() query: { page?: string; limit?: string; status?: string; projectId?: string; q?: string },
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.contracts.listAdminContracts(req.authUser.id, query);
  }

  @Get(':contractId')
  get(@Param('contractId', ParseUUIDPipe) contractId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.contracts.getAdminContract(req.authUser.id, contractId);
  }

  @Post(':contractId/terminate')
  @HttpCode(200)
  @RequireIranIp()
  terminate(
    @Param('contractId', ParseUUIDPipe) contractId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string }; authSessionId?: string },
  ) {
    return this.contracts.terminateContract(req.authUser.id, contractId, body, req.ip, req.authSessionId, req.requestId);
  }
}

@Controller('public/contracts/plans/:planId/template')
export class PublicContractTemplateController {
  constructor(private readonly contracts: ContractTemplatesService) {}
  @Get() get(@Param('planId', ParseUUIDPipe) planId: string) { return this.contracts.getCurrentPublic(planId); }
}

@Controller('contracts')
@UseGuards(SessionGuard)
export class CustomerContractsController {
  constructor(private readonly contracts: ContractTemplatesService) {}

  @Post()
  create(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.contracts.createCustomerContract(req.authUser.id, body);
  }

  @Get(':contractId')
  get(@Param('contractId', ParseUUIDPipe) id: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.contracts.getCustomerContract(req.authUser.id, id);
  }

  @Put(':contractId/parameters')
  updateParameters(
    @Param('contractId', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.contracts.updateContractCustomParameters(req.authUser.id, id, body, req.requestId);
  }

  @Get(':contractId/pdf')
  async downloadPdf(
    @Param('contractId', ParseUUIDPipe) id: string,
    @Req() req: RequestWithId & { authUser: { id: string } },
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const file = await this.contracts.getContractPdfStream(req.authUser.id, id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
    res.setHeader('Content-Length', String(file.contentLength));
    res.setHeader('X-Content-Hash', file.contentHash);
    res.setHeader('Cache-Control', 'no-store');
    return new StreamableFile(file.stream);
  }

  @Post(':contractId/sign')
  @RequireIranIp()
  sign(
    @Param('contractId', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string }; authSessionId?: string },
  ) {
    return this.contracts.signCustomerContract(req.authUser.id, id, body, req.ip, req.authSessionId, req.requestId);
  }

  @Post(':contractId/sign/challenge')
  @HttpCode(202)
  @RequireIranIp()
  signChallenge(
    @Param('contractId', ParseUUIDPipe) id: string,
    @Req() req: RequestWithId & { authUser: { id: string }; authSessionId: string },
  ) {
    return this.contracts.requestContractSignChallenge(req.authUser.id, req.authSessionId, id, req.ip, req.get('user-agent'), req.requestId);
  }

  @Post(':contractId/sign/confirm')
  @RequireIranIp()
  signConfirm(
    @Param('contractId', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string }; authSessionId: string },
  ) {
    return this.contracts.confirmContractSign(req.authUser.id, req.authSessionId, id, body, req.ip, req.requestId);
  }
}

@Controller('admin/contracts/settings')
@UseGuards(SessionGuard)
export class AdminContractSettingsController {
  constructor(private readonly settings: ContractSettingsService) {}

  @Get()
  list(@Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.settings.listAdminSettings(req.authUser.id);
  }

  @Put(':profileType')
  upsert(
    @Param('profileType') profileType: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.settings.upsertAdminProfile(req.authUser.id, profileType, body, req.requestId);
  }
}

@Controller('admin/contracts/parameters')
@UseGuards(SessionGuard)
export class AdminContractParametersController {
  constructor(private readonly settings: ContractSettingsService) {}

  @Get()
  list(@Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.settings.listCustomParameters(req.authUser.id);
  }

  @Post()
  create(@Body() body: unknown, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.settings.createCustomParameter(req.authUser.id, body, req.requestId);
  }

  @Patch(':parameterId')
  update(
    @Param('parameterId', ParseUUIDPipe) parameterId: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.settings.updateCustomParameter(req.authUser.id, parameterId, body, req.requestId);
  }

  @Delete(':parameterId')
  disable(@Param('parameterId', ParseUUIDPipe) parameterId: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.settings.deleteCustomParameter(req.authUser.id, parameterId, req.requestId);
  }
}

@Controller('admin/contracts/locales')
@UseGuards(SessionGuard)
export class AdminContractLocalesController {
  constructor(private readonly settings: ContractSettingsService) {}

  @Get()
  list(@Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.settings.listDocumentLocales(req.authUser.id);
  }

  @Put(':locale')
  upsert(
    @Param('locale') locale: string,
    @Body() body: unknown,
    @Req() req: RequestWithId & { authUser: { id: string } },
  ) {
    return this.settings.upsertDocumentLocale(req.authUser.id, locale, body, req.requestId);
  }

  @Delete(':locale')
  disable(@Param('locale') locale: string, @Req() req: RequestWithId & { authUser: { id: string } }) {
    return this.settings.disableDocumentLocale(req.authUser.id, locale, req.requestId);
  }
}

@Controller('public/contracts/tax-preview')
export class PublicContractTaxPreviewController {
  constructor(private readonly settings: ContractSettingsService) {}

  @Get()
  preview(
    @Query('customerType') customerType: string | undefined,
    @Query('requiresOfficialTaxInvoice') requiresOfficialTaxInvoice: string | undefined,
  ) {
    return this.settings.getPublicTaxPreview(customerType, requiresOfficialTaxInvoice);
  }
}

@Controller('projects/:projectId/contracts')
@UseGuards(SessionGuard)
export class ProjectContractsController {
  constructor(private readonly contracts: ContractTemplatesService) {}
  @Get() list(@Param('projectId', ParseUUIDPipe) projectId: string, @Req() req: RequestWithId & { authUser: { id: string } }) { return this.contracts.listProjectContracts(req.authUser.id, projectId); }
}
