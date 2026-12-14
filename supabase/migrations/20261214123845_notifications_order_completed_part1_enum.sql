-- PRD 9, A-85: managers are notified when a technician completes an order.
-- The new value is committed here, before part 2 creates the functions that send it.

alter type public.notification_type add value 'order_completed';
