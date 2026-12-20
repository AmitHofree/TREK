import {
  shoppingBatchCreateRequestSchema,
  shoppingCreateItemRequestSchema,
  shoppingReorderRequestSchema,
  shoppingUpdateItemRequestSchema,
} from '@trek/shared';

import { createZodDto } from 'nestjs-zod';

export class ShoppingCreateItemDto extends createZodDto(shoppingCreateItemRequestSchema) {}
export class ShoppingBatchCreateDto extends createZodDto(shoppingBatchCreateRequestSchema) {}
export class ShoppingUpdateItemDto extends createZodDto(shoppingUpdateItemRequestSchema) {}
export class ShoppingReorderDto extends createZodDto(shoppingReorderRequestSchema) {}
