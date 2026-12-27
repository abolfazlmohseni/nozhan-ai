import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { domainToASCII } from 'node:url';
import { AuditSource, AuditStatus, SiteEnvironment } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DOMAIN_RE = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('INVALID_REQUEST_BODY');
  return value as Record<string, unknown>;
}

@Injectable()
export class SitesService {
  constructor(
    private readonly db: PrismaService,
    private readonly authorization: AuthorizationService,
  ) {}

  async listCompanySites(actorId: string, companyId: string) {
    await this.authorization.requireCompanyPermission(actorId, companyId, 'sites.read');
    return this.db.site.findMany({
      where: { companyId, deletedAt: null },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        companyId: true,
        domainAscii: true,
        siteUrl: true,
        environment: true,
        status: true,
        createdAt: true,
      },
    });
  }

  async createCompanySite(actorId: string, companyId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireCompanyPermission(actorId, companyId, 'sites.manage');
    const body = asRecord(raw);
    if (typeof body.domain !== 'string' || !body.domain.trim()) {
      throw new BadRequestException('INVALID_SITE_DOMAIN');
    }
    const domainAscii = domainToASCII(body.domain.trim().toLowerCase());
    if (!domainAscii || !DOMAIN_RE.test(domainAscii)) {
      throw new BadRequestException('INVALID_SITE_DOMAIN');
    }

    const rawEnv = body.environment ?? SiteEnvironment.PRODUCTION;
    if (rawEnv !== SiteEnvironment.PRODUCTION && rawEnv !== SiteEnvironment.STAGING) {
      throw new BadRequestException('INVALID_SITE_ENVIRONMENT');
    }

    const siteUrl =
      body.siteUrl === undefined
        ? `https://${domainAscii}`
        : this.validateSiteUrl(body.siteUrl, domainAscii);

    try {
      return await this.db.$transaction(async tx => {
        const site = await tx.site.create({
          data: {
            companyId,
            domainAscii,
            siteUrl,
            environment: rawEnv,
            createdById: actorId,
          },
          select: {
            id: true,
            companyId: true,
            domainAscii: true,
            siteUrl: true,
            environment: true,
            status: true,
            createdAt: true,
          },
        });
        await tx.auditLog.create({
          data: {
            actorId,
            requestId: requestId ?? null,
            action: 'site.created',
            resourceType: 'Site',
            resourceId: site.id,
            source: AuditSource.API,
            status: AuditStatus.SUCCESS,
            newValues: { companyId, domainAscii, environment: rawEnv },
          },
        });
        return site;
      });
    } catch (error) {
      if (this.isUniqueViolation(error)) throw new ConflictException('SITE_ALREADY_REGISTERED');
      throw error;
    }
  }

  async listProjectSites(actorId: string, projectId: string) {
    await this.authorization.requireProjectPermission(actorId, projectId, 'project.sites.read');
    const links = await this.db.projectSite.findMany({
      where: { projectId, site: { deletedAt: null } },
      orderBy: [{ createdAt: 'desc' }],
      select: {
        createdAt: true,
        site: {
          select: {
            id: true,
            companyId: true,
            domainAscii: true,
            siteUrl: true,
            environment: true,
            status: true,
          },
        },
      },
    });
    return links.map(link => ({ ...link.site, linkedAt: link.createdAt }));
  }

  async linkSiteToProject(actorId: string, projectId: string, raw: unknown, requestId?: string) {
    await this.authorization.requireProjectPermission(actorId, projectId, 'project.sites.manage');
    const body = asRecord(raw);
    if (typeof body.siteId !== 'string' || !UUID_RE.test(body.siteId)) {
      throw new BadRequestException('INVALID_SITE_ID');
    }
    const siteId = body.siteId;

    const project = await this.db.project.findFirst({
      where: { id: projectId, status: 'ACTIVE', deletedAt: null, company: { isActive: true, deletedAt: null } },
      select: { id: true, companyId: true },
    });
    if (!project) throw new NotFoundException('PROJECT_NOT_FOUND');

    const site = await this.db.site.findFirst({
      where: { id: siteId, companyId: project.companyId, deletedAt: null },
      select: { id: true, companyId: true, domainAscii: true },
    });
    if (!site) throw new NotFoundException('SITE_NOT_FOUND_IN_COMPANY');

    try {
      return await this.db.$transaction(async tx => {
        const link = await tx.projectSite.create({
          data: {
            projectId: project.id,
            siteId: site.id,
            companyId: project.companyId,
            createdById: actorId,
          },
          select: { projectId: true, siteId: true, companyId: true, createdAt: true },
        });
        await tx.auditLog.create({
          data: {
            actorId,
            requestId: requestId ?? null,
            action: 'project.site_linked',
            resourceType: 'ProjectSite',
            resourceId: `${project.id}:${site.id}`,
            source: AuditSource.API,
            status: AuditStatus.SUCCESS,
            newValues: { companyId: project.companyId, projectId: project.id, siteId: site.id, domainAscii: site.domainAscii },
          },
        });
        return link;
      });
    } catch (error) {
      if (this.isUniqueViolation(error)) throw new ConflictException('SITE_ALREADY_LINKED_TO_PROJECT');
      throw error;
    }
  }

  private validateSiteUrl(value: unknown, expectedDomain: string): string {
    if (typeof value !== 'string' || value.length > 500) throw new BadRequestException('INVALID_SITE_URL');
    let parsed: URL;
    try {
      parsed = new URL(value.trim());
    } catch {
      throw new BadRequestException('INVALID_SITE_URL');
    }
    if (parsed.protocol !== 'https:') throw new BadRequestException('INVALID_SITE_URL');
    const hostAscii = domainToASCII(parsed.hostname.toLowerCase());
    if (hostAscii !== expectedDomain) throw new BadRequestException('SITE_URL_DOMAIN_MISMATCH');
    return parsed.origin + (parsed.pathname === '/' ? '' : parsed.pathname);
  }

  private isUniqueViolation(error: unknown) {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
  }
}
