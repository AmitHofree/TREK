import { ADDON_IDS } from '../../addons';
import type { User } from '../../types';
import { RequireAddon } from '../addons/require-addon.decorator';
import { TripAddonGuard } from '../addons/trip-addon.guard';
import { CurrentUser } from '../auth-core/current-user.decorator';
import { JwtAuthGuard } from '../auth-core/jwt-auth.guard';
import { ResponseContract } from '../common/response-contract';
import { RequirePermission, TripAccessGuard } from '../permissions/trip-access.guard';
import { ShoppingToBudgetDto } from './shopping-budget.dto';
import { ShoppingBudgetService } from './shopping-budget.service';
import { Body, Controller, Headers, Param, Post, UseGuards } from '@nestjs/common';
import { shoppingToBudgetResponseSchema } from '@trek/shared';

@Controller('api/trips/:tripId/shopping')
@UseGuards(JwtAuthGuard, TripAccessGuard, TripAddonGuard)
@RequireAddon(ADDON_IDS.PACKING, 'Packing')
export class ShoppingBudgetController {
  constructor(private readonly shoppingBudget: ShoppingBudgetService) {}

  @RequirePermission('packing_edit')
  @Post('to-budget')
  @ResponseContract(shoppingToBudgetResponseSchema)
  async toBudget(
    @CurrentUser() user: User,
    @Param('tripId') tripId: string,
    @Body() body: ShoppingToBudgetDto,
    @Headers('x-socket-id') socketId?: string,
  ) {
    const { budgetItem, items } = await this.shoppingBudget.transferToBudget(tripId, body, user);
    this.shoppingBudget.broadcast(tripId, 'budget:created', { item: budgetItem }, socketId);
    for (const item of items) {
      this.shoppingBudget.broadcast(tripId, 'shopping:updated', { item }, socketId);
    }
    return { budgetItem, items };
  }
}
