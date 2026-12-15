import { z } from "zod";
import { prepareSalesBrief, salesBriefSchema, salesPresentation, salesPresentationSchema } from "./procedural.ts";

const ref = z.string().trim().min(1).max(256);
const timestamp = z.string().datetime({ offset: true });
const sourceSchema = z.strictObject({
  sourceRef: ref, tenantId: ref, opportunityRef: ref,
  version: z.number().int().nonnegative(), validUntil: timestamp,
  statements: z.array(z.string().trim().min(1).max(2000)).max(100),
});
const receiptSchema = z.strictObject({
  receiptRef: ref, tenantId: ref, opportunityRef: ref,
  version: z.number().int().nonnegative(),
  outcome: z.literal("confirmed"), kind: z.enum(["sale", "delivery"]),
});
export interface SalesEvidencePort {
  // Host resolves tenant-scoped evidence; never accept evidence records from model input.
  source(ref: string, tenantId: string, signal: AbortSignal): Promise<unknown>;
  receipt(ref: string, tenantId: string, signal: AbortSignal): Promise<unknown>;
}
export interface SalesEvidenceContext {
  tenantId: string;
  now: string;
  signal: AbortSignal;
}
export async function prepareVerifiedSalesBrief(raw: unknown, ctx: SalesEvidenceContext, port: SalesEvidencePort) {
  const brief = salesBriefSchema.parse(raw);
  const now = Date.parse(timestamp.parse(ctx.now));
  const sources = new Map<string, z.infer<typeof sourceSchema>>();
  for (const fact of brief.facts) {
    ctx.signal.throwIfAborted();
    let source = sources.get(fact.sourceRef);
    if (!source) {
      source = sourceSchema.parse(await port.source(fact.sourceRef, ctx.tenantId, ctx.signal));
      ctx.signal.throwIfAborted();
      sources.set(fact.sourceRef, source);
    }
    if (source.sourceRef !== fact.sourceRef || source.tenantId !== ctx.tenantId ||
        source.opportunityRef !== brief.opportunityRef || source.version !== brief.version ||
        Date.parse(source.validUntil) <= now || !source.statements.includes(fact.statement)) {
      throw Error("SALES_BRIEF_EVIDENCE_MISMATCH");
    }
  }
  ctx.signal.throwIfAborted();
  return prepareSalesBrief(brief);
}
const presentationInput = salesPresentationSchema.extend({
  opportunityRef: ref, version: z.number().int().nonnegative(),
}).strict();
export async function prepareVerifiedSalesPresentation(raw: unknown, ctx: SalesEvidenceContext, port: SalesEvidencePort) {
  const { opportunityRef, version, ...presentation } = presentationInput.parse(raw);
  ctx.signal.throwIfAborted();
  if (presentation.verifiedReceiptRef) {
    const receipt = receiptSchema.parse(await port.receipt(presentation.verifiedReceiptRef, ctx.tenantId, ctx.signal));
    ctx.signal.throwIfAborted();
    const expected = presentation.stage === "won_verified" ? "sale" : presentation.stage === "sent" ? "delivery" : null;
    if (!expected || receipt.receiptRef !== presentation.verifiedReceiptRef ||
        receipt.tenantId !== ctx.tenantId || receipt.opportunityRef !== opportunityRef ||
        receipt.version !== version || receipt.kind !== expected) {
      throw Error("SALES_PRESENTATION_EVIDENCE_MISMATCH");
    }
  }
  return salesPresentation(presentation);
}
