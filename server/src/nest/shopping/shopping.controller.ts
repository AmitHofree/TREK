import { ADDON_IDS } from '../../addons';
import type { User } from '../../types';
import { RequireAddon } from '../addons/require-addon.decorator';
import { TripAddonGuard } from '../addons/trip-addon.guard';
import { CurrentUser } from '../auth-core/current-user.decorator';
import { JwtAuthGuard } from '../auth-core/jwt-auth.guard';
import { ResponseContract } from '../common/response-contract';
import { rowId } from '../common/row-id.pipe';
import { RequirePermission, TripAccessGuard } from '../permissions/trip-access.guard';
import {
  ShoppingBatchCreateDto,
  ShoppingCreateItemDto,
  ShoppingReorderDto,
  ShoppingUpdateItemDto,
} from './shopping.dto';
import { ShoppingService } from './shopping.service';
import { Body, Controller, Delete, Get, Headers, HttpException, Param, Post, Put, UseGuards } from '@nestjs/common';
import {
  shoppingBatchCreateResponseSchema,
  shoppingClearCheckedResponseSchema,
  shoppingItemResponseSchema,
  shoppingListResponseSchema,
  successResponseSchema,
} from '@trek/shared';

@Controller('api/trips/:tripId/shopping')
@UseGuards(JwtAuthGuard, TripAccessGuard, TripAddonGuard)
@RequireAddon(ADDON_IDS.PACKING, 'Packing')
export class ShoppingController {
  constructor(private readonly shopping: ShoppingService) {}

  @Get()
  @ResponseContract(shoppingListResponseSchema)
  async list(@Param('tripId') tripId: string) {
    return { items: await this.shopping.listItems(tripId) };
  }

  @RequirePermission('packing_edit')
  @Post()
  @ResponseContract(shoppingItemResponseSchema)
  async create(
    @Param('tripId') tripId: string,
    @Body() body: ShoppingCreateItemDto,
    @Headers('x-socket-id') socketId?: string,
  ) {
    const item = await this.shopping.createItem(tripId, body);
    this.shopping.broadcast(tripId, 'shopping:created', { item }, socketId);
    return { item };
  }

  @RequirePermission('packing_edit')
  @Post('batch')
  @ResponseContract(shoppingBatchCreateResponseSchema)
  async createBatch(
    @Param('tripId') tripId: string,
    @Body() body: ShoppingBatchCreateDto,
    @Headers('x-socket-id') socketId?: string,
  ) {
    const items = await this.shopping.createBatch(tripId, body.items);
    this.shopping.broadcast(tripId, 'shopping:batch-created', { items }, socketId);
    return { items };
  }

  @RequirePermission('packing_edit')
  @Put('reorder')
  @ResponseContract(successResponseSchema)
  async reorder(
    @CurrentUser() user: User,
    @Param('tripId') tripId: string,
    @Body() body: ShoppingReorderDto,
    @Headers('x-socket-id') socketId?: string,
  ) {
    await this.shopping.reorder(tripId, body.orderedIds, this.shopping.restWriter(tripId, user, socketId));
    return { success: true as const };
  }

  @RequirePermission('packing_edit')
  @Delete('checked')
  @ResponseContract(shoppingClearCheckedResponseSchema)
  async clearChecked(@Param('tripId') tripId: string, @Headers('x-socket-id') socketId?: string) {
    const deletedIds = await this.shopping.clearChecked(tripId);
    if (deletedIds.length > 0) {
      this.shopping.broadcast(tripId, 'shopping:cleared', { deletedIds }, socketId);
    }
    return { deleted: deletedIds.length, deletedIds };
  }

  @RequirePermission('packing_edit')
  @Put(':id')
  @ResponseContract(shoppingItemResponseSchema)
  async update(
    @Param('tripId') tripId: string,
    @Param('id', rowId('Item not found')) itemId: number,
    @Body() body: ShoppingUpdateItemDto,
    @Headers('x-socket-id') socketId?: string,
  ) {
    const updated = await this.shopping.updateItem(tripId, itemId, body, Object.keys(body));
    if (!updated) throw new HttpException({ error: 'Item not found' }, 404);
    this.shopping.broadcast(tripId, 'shopping:updated', { item: updated }, socketId);
    return { item: updated };
  }

  @RequirePermission('packing_edit')
  @Delete(':id')
  @ResponseContract(successResponseSchema)
  async remove(
    @Param('tripId') tripId: string,
    @Param('id', rowId('Item not found')) itemId: number,
    @Headers('x-socket-id') socketId?: string,
  ) {
    if (!(await this.shopping.deleteItem(tripId, itemId))) {
      throw new HttpException({ error: 'Item not found' }, 404);
    }
    this.shopping.broadcast(tripId, 'shopping:deleted', { itemId }, socketId);
    return { success: true as const };
  }
}
