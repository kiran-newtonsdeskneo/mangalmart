import type { FulfillmentType, OrderStatus } from '../types';

export interface OrderStatusTransitionEvent {
  orderDocId: string;
  orderId: string;
  previousStatus: OrderStatus;
  nextStatus: OrderStatus;
  fulfillmentType: FulfillmentType;
  timestamp: number;
}

export type OrderStatusHook = (event: OrderStatusTransitionEvent) => void;

const statusHooks = new Set<OrderStatusHook>();

/**
 * Registers a listener for live order status transitions (e.g. Pending -> Packing -> Ready for Pickup).
 * Future push notification / analytics integrations can subscribe here without changing UI listeners.
 */
export function registerOrderStatusHook(hook: OrderStatusHook): () => void {
  statusHooks.add(hook);
  return () => {
    statusHooks.delete(hook);
  };
}

export function emitOrderStatusTransition(event: OrderStatusTransitionEvent): void {
  statusHooks.forEach((hook) => {
    try {
      hook(event);
    } catch (err) {
      console.error('Order status hook error:', err);
    }
  });
}
