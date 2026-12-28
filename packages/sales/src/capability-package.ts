import { z } from "zod";
import { calculate, quoteSnapshotSchema } from "./quote-sdk.ts";

export const SALES_QUOTE_CAPABILITY = "sales.quote.calculate";
const ref = z.string().trim().min(1).max(200);
const requestSchema = z.strictObject({
  snapshotRef: ref,
  lines: quoteSnapshotSchema.shape.lines,
  discountMandateRef: ref.optional(),
});
export interface SalesCapabilityContext {
  tenantId: string;
  actorId: string;
  idempotencyKey: string;
  signal: AbortSignal;
}
export interface SalesQuoteAuthorityPort {
  // Trusted host must enforce actor, resource and mandate grants, and return
  // current authoritative prices/tax/stock and time, never model supplied.
  resolveQuote(input: {
    snapshotRef: string;
    discountMandateRef?: string;
    tenantId: string;
    actorId: string;
    idempotencyKey: string;
    signal: AbortSignal;
    // Host authorizes the exact requested products, quantities and discounts.
    lines: z.infer<typeof requestSchema>["lines"];
  }): Promise<unknown>;
}
const authoritySnapshotSchema = quoteSnapshotSchema.omit({lines:true,orderDiscountBasisPoints:true});
export const salesCapabilityManifest = {
  packageName:"@agntia-ventas/sales", version:"0.1.0", contractVersion:1,
  origin:"agntia-ventas",
  capabilities:[{
    id:SALES_QUOTE_CAPABILITY, version:"1.0.0", name:"Calculate sales quote",
    description:"Calculate a draft from host-resolved commercial snapshot and authorized discount mandate. No sending or ordering.",
    kind:"tool", inputs:z.toJSONSchema(requestSchema), outputs:{type:"object",description:"Draft quote with totals and snapshot hash"},
    preconditions:["Host resolves tenant and actor scoped snapshot and mandate"],
    sideEffects:[], permissions:[], risk:"low", idempotency:"idempotent",
    retryable:false, compensatable:false, requiresApproval:false, tags:["sales","draft"],
  }],
} as const;

/** Single C8 adapter. No grants are created here. */
export function createSalesCapabilityPackage(port: SalesQuoteAuthorityPort) {
  return {
    manifest:salesCapabilityManifest,
    executors:{
      [SALES_QUOTE_CAPABILITY]:async(raw:unknown,ctx:SalesCapabilityContext)=>{
        ctx.signal.throwIfAborted();
        const request=requestSchema.parse(raw);
        const snapshot=authoritySnapshotSchema.parse(await port.resolveQuote({
          snapshotRef:request.snapshotRef,
          ...(request.discountMandateRef ? {discountMandateRef:request.discountMandateRef} : {}),
          tenantId:ctx.tenantId,actorId:ctx.actorId,idempotencyKey:ctx.idempotencyKey,signal:ctx.signal,
          lines:structuredClone(request.lines),
        }));
        ctx.signal.throwIfAborted();
        if(snapshot.tenantId!==ctx.tenantId) throw Error("SALES_QUOTE_TENANT_MISMATCH");
        if(snapshot.discountMandate?.id!==request.discountMandateRef) throw Error("SALES_QUOTE_MANDATE_MISMATCH");
        if(snapshot.products.some(p=>Date.parse(p.stockAt)>Date.parse(snapshot.now))) throw Error("SALES_QUOTE_FUTURE_STOCK");
        const output=await calculate({...snapshot,lines:request.lines});
        ctx.signal.throwIfAborted();
        return {output};
      },
    },
  };
}
