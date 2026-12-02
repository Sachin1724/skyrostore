import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { orderDeliveredEmail, sendEmail } from "../lib/email";

/** Fires for both paths that mark a parcel delivered: the admin button and the courier tracking sweep. */
export default async function orderDeliveredEmailHandler({
  event,
  container,
}: SubscriberArgs<{ id: string; no_notification?: boolean }>) {
  if (!event.data?.id || event.data.no_notification) return;

  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: links } = await query.graph({
    entity: "order_fulfillment",
    fields: ["order_id"],
    filters: { fulfillment_id: event.data.id },
  });
  const orderId = (links?.[0] as any)?.order_id;
  if (!orderId) return;

  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "email", "display_id"],
    filters: { id: orderId },
  });
  const order = orders?.[0] as any;
  if (!order?.email) return;

  const { subject, html } = orderDeliveredEmail(order);
  await sendEmail(order.email, subject, html);
}

export const config: SubscriberConfig = {
  event: "delivery.created",
};
