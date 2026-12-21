import { ShoppingItems } from '../../db/entities/ShoppingItems.entity';
import { AddonsModule } from '../addons/addons.module';
import { McpSharedModule } from '../mcp-shared/mcp-shared.module';
import { PermissionsModule } from '../permissions/permissions.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { TripMembershipModule } from '../trip-membership/trip-membership.module';
import { ShoppingController } from './shopping.controller';
import { ShoppingMcp } from './shopping.mcp';
import { ShoppingService } from './shopping.service';
import { MikroOrmModule } from '@mikro-orm/nestjs';
import { Module } from '@nestjs/common';

@Module({
  imports: [
    TripMembershipModule,
    MikroOrmModule.forFeature([ShoppingItems]),
    McpSharedModule,
    PermissionsModule,
    RealtimeModule,
    AddonsModule,
  ],
  controllers: [ShoppingController],
  providers: [ShoppingService, ShoppingMcp],
  exports: [ShoppingService],
})
export class ShoppingModule {}
