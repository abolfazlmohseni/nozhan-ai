import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { CompaniesModule } from '../companies/companies.module.js';
import { CompanyProjectsController, ProjectMembersController } from './projects.controller.js';

@Module({ imports: [CompaniesModule, IdentityModule], controllers: [CompanyProjectsController, ProjectMembersController] })
export class ProjectsModule {}
