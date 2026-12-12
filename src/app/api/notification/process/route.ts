import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const now = new Date();
  const jobs = await prisma.emailJob.findMany({
    where: {
      sentAt: null,
      attempts: { lt: 5 },
      nextAt: { lte: now },
      OR: [{ leaseUntil: null }, { leaseUntil: { lt: now } }],
    },
    take: 3,
    orderBy: { nextAt: "asc" },
  });
  let sent = 0;
  for (const job of jobs) {
    const claim = await prisma.emailJob.updateMany({
      where: {
        id: job.id,
        sentAt: null,
        attempts: job.attempts,
        OR: [{ leaseUntil: null }, { leaseUntil: { lt: now } }],
      },
      data: {
        leaseUntil: new Date(Date.now() + 120000),
        attempts: { increment: 1 },
      },
    });
    if (!claim.count) continue;
    try {
      await sendEmail(
        {
          to: job.recipient,
          subject: job.subject,
          text: job.body,
          html: job.body
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;"),
        },
        job.id,
      );
      await prisma.emailJob.update({
        where: { id: job.id },
        data: { sentAt: new Date(), leaseUntil: null },
      });
      sent++;
    } catch {
      await prisma.emailJob.update({
        where: { id: job.id },
        data: {
          leaseUntil: null,
          nextAt: new Date(Date.now() + 60000 * 2 ** job.attempts),
        },
      });
    }
  }
  return NextResponse.json({ sent });
}
