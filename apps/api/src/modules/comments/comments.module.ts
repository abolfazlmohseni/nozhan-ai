import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { IdentityModule } from '../identity/identity.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { CommentsService } from './comments.service.js';
import {
  AdminCommentsController,
  PublicCommentsController,
  UserCommentsController,
} from './comments.controller.js';

@Module({
  imports: [PrismaModule, IdentityModule, AuthorizationModule, NotificationsModule],
  controllers: [PublicCommentsController, UserCommentsController, AdminCommentsController],
  providers: [CommentsService],
  exports: [CommentsService],
})
export class CommentsModule {}
