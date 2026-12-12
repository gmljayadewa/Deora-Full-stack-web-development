import type { Prisma } from "@prisma/client";
const base = () =>
  process.env.NODE_ENV === "production"
    ? "https://www.deora.store"
    : "http://localhost:3000";
export async function queueOrderEmail(
  tx: Prisma.TransactionClient,
  recipient: string,
  orderId: string,
  event: string,
) {
  await tx.emailJob.create({
    data: {
      recipient,
      subject: `Deora order ${event}`,
      body: `Your Deora order ${orderId}: ${event}. View your order at ${base()}/account.`,
    },
  });
}
export async function queueAdminEmail(
  tx: Prisma.TransactionClient,
  orderId: string,
  event: string,
  details = "",
) {
  const recipient = process.env.ADMIN_NOTIFICATION_EMAIL?.trim();
  if (!recipient) return;
  await tx.emailJob.create({
    data: {
      recipient,
      subject: `Deora: ${event}`,
      body: `${event}\nOrder: ${orderId}\n${details}\n${base()}/admin/orders`,
    },
  });
}
