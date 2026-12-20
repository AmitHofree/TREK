import type {
  ShoppingBatchCreateRequest,
  ShoppingBatchCreateResponse,
  ShoppingClearCheckedResponse,
  ShoppingCreateItemRequest,
  ShoppingItemResponse,
  ShoppingListResponse,
  ShoppingToBudgetRequest,
  ShoppingToBudgetResponse,
  ShoppingUpdateItemRequest,
} from '@trek/shared';
import apiClient from './client';

export const shoppingApi = {
  list: (tripId: number | string): Promise<ShoppingListResponse> =>
    apiClient.get(`/trips/${tripId}/shopping`).then((r) => r.data),
  create: (tripId: number | string, data: ShoppingCreateItemRequest): Promise<ShoppingItemResponse> =>
    apiClient.post(`/trips/${tripId}/shopping`, data).then((r) => r.data),
  createBatch: (tripId: number | string, data: ShoppingBatchCreateRequest): Promise<ShoppingBatchCreateResponse> =>
    apiClient.post(`/trips/${tripId}/shopping/batch`, data).then((r) => r.data),
  update: (tripId: number | string, id: number, data: ShoppingUpdateItemRequest): Promise<ShoppingItemResponse> =>
    apiClient.put(`/trips/${tripId}/shopping/${id}`, data).then((r) => r.data),
  delete: (tripId: number | string, id: number): Promise<void> =>
    apiClient.delete(`/trips/${tripId}/shopping/${id}`).then(() => undefined),
  clearChecked: (tripId: number | string): Promise<ShoppingClearCheckedResponse> =>
    apiClient.delete(`/trips/${tripId}/shopping/checked`).then((r) => r.data),
  reorder: (tripId: number | string, orderedIds: number[]): Promise<void> =>
    apiClient.put(`/trips/${tripId}/shopping/reorder`, { orderedIds }).then(() => undefined),
  toBudget: (tripId: number | string, data: ShoppingToBudgetRequest): Promise<ShoppingToBudgetResponse> =>
    apiClient.post(`/trips/${tripId}/shopping/to-budget`, data).then((r) => r.data),
};
