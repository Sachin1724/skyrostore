import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { refundIssuedEmail, sendEmail } from "../lib/email";

/** Covers admin refunds and the automatic refund on self-cancel. */
export default async function paymentRefundedEmailHandler({ event, container }: SubscriberArgs<{ id: string }>) {
  if (!event.data?.id) return;

  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: payments } = await query.graph({
    entity: "payment",
    fields: [
      "id",
      "refunds.amount",
      "refunds.created_at",
      "payment_collection.order.email",
      "payment_collection.order.display_id",
      "payment_collection.order.currency_code",
    ],
    filters: { id: event.data.id },
  });
  const payment = payments?.[0] as any;
  const order = payment?.payment_collection?.order;
  const latest = [...(payment?.refunds ?? [])].sort(
    (a: any, b: any) => +new Date(b.created_at) - +new Date(a.created_at)
  )[0];
  if (!order?.email || !latest) return;

  const { subject, html } = refundIssuedEmail(order, Number(latest.amount));
  await sendEmail(order.email, subject, html);
}

export const config: SubscriberConfig = {
  event: "payment.refunded",
};
