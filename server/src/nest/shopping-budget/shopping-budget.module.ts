import { AddonsModule } from '../addons/addons.module';
import { BudgetModule } from '../budget/budget.module';
import { McpSharedModule } from '../mcp-shared/mcp-shared.module';
import { PermissionsModule } from '../permissions/permissions.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { ShoppingModule } from '../shopping/shopping.module';
import { TripMembershipModule } from '../trip-membership/trip-membership.module';
import { ShoppingBudgetController } from './shopping-budget.controller';
import { ShoppingBudgetMcp } from './shopping-budget.mcp';
import { ShoppingBudgetService } from './shopping-budget.service';
import { Module } from '@nestjs/common';

@Module({
  imports: [
    ShoppingModule,
    BudgetModule,
    AddonsModule,
    PermissionsModule,
    RealtimeModule,
    TripMembershipModule,
    McpSharedModule,
  ],
  controllers: [ShoppingBudgetController],
  providers: [ShoppingBudgetService, ShoppingBudgetMcp],
  exports: [ShoppingBudgetService],
})
export class ShoppingBudgetModule {}
