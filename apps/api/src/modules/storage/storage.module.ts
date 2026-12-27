import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { MediaOptimizerService } from './media-optimizer.service.js';
import { StorageDriversService } from './storage-drivers.service.js';
import { StorageService } from './storage.service.js';
import {
  AdminStorageAssetsController,
  AdminStorageBackendsController,
  AdminStorageRoutingRulesController,
  CompanyAssetsController,
  PublicMediaController,
  StorageAssetsController,
} from './storage.controller.js';

@Module({
  imports: [PrismaModule, IdentityModule, AuthorizationModule],
  controllers: [
    AdminStorageBackendsController,
    AdminStorageRoutingRulesController,
    AdminStorageAssetsController,
    StorageAssetsController,
    CompanyAssetsController,
    PublicMediaController,
  ],
  providers: [StorageService, MediaOptimizerService, StorageDriversService],
  exports: [StorageService, MediaOptimizerService, StorageDriversService],
})
export class StorageModule {}
