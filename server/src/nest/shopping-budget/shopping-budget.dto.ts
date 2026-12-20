import { shoppingToBudgetRequestSchema } from '@trek/shared';

import { createZodDto } from 'nestjs-zod';

export class ShoppingToBudgetDto extends createZodDto(shoppingToBudgetRequestSchema) {}
