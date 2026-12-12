import { prisma, TX_OPTIONS } from "@/lib/prisma";
import { requireAdmin, authErrorResponse } from "@/lib/require-admin";
import {
  headers,
  parseProducts,
  validateProductImportRows,
} from "@/lib/product-import";
import { csvResponse } from "@/lib/report-csv";
import { createHash } from "node:crypto";
export async function GET() {
  const auth = await requireAdmin();
  const err = authErrorResponse(auth);
  if (err) return err;
  return csvResponse("deora-product-template", headers, []);
}
export async function POST(req: Request) {
  const auth = await requireAdmin();
  const err = authErrorResponse(auth);
  if (err) return err;
  try {
    if (!req.body)
      return Response.json({ message: "Missing body" }, { status: 400 });
    const reader = req.body.getReader();
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let raw = "",
      size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 1024 * 1024) {
        await reader.cancel();
        return Response.json({ message: "File too large" }, { status: 413 });
      }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
    const body = JSON.parse(raw);
    if (
      typeof body.csv !== "string" ||
      !["add", "update", "both"].includes(body.mode) ||
      typeof body.confirm !== "boolean"
    )
      throw Error("Invalid request");
    const rows = parseProducts(body.csv);
    const result = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.product.findMany({
          select: {
            id: true,
            sku: true,
            name: true,
            categoryId: true,
            updatedAt: true,
          },
        });
        const categories = await tx.category.findMany({
          select: { id: true, name: true },
        });
        validateProductImportRows(rows, existing, categories, body.mode);
        const fingerprint = createHash("sha256")
          .update(
            JSON.stringify([
              body.csv,
              body.mode,
              existing.sort((a, b) => a.id.localeCompare(b.id)),
              categories.sort((a, b) => a.id.localeCompare(b.id)),
            ]),
          )
          .digest("hex");
        if (body.confirm) {
          if (body.fingerprint !== fingerprint)
            throw Error("Catalogue changed. Preview again.");
          for (const r of rows) {
            if (r.id)
              await tx.product.update({ where: { id: r.id }, data: r.data });
            else
              await tx.product.create({
                data: { ...r.data, inventory: { create: { quantity: 0 } } },
              });
          }
        }
        return {
          fingerprint,
          added: rows.filter((r) => !r.id).length,
          updated: rows.filter((r) => r.id).length,
          rows: rows.map((r) => ({
            id: r.id,
            sku: r.sku || "Generated on import",
            name: r.data.name,
            price: r.data.price,
          })),
        };
      },
      { ...TX_OPTIONS, isolationLevel: "Serializable" },
    );
    return Response.json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Import failed";
    return Response.json(
      {
        message:
          /^(Record |Unknown |Duplicate |Row |Catalogue |Use the |Import 1|Unexpected |Invalid |Unclosed )/.test(
            message,
          )
            ? message
            : "Import failed. No changes saved. Preview again.",
      },
      { status: 400 },
    );
  }
}
