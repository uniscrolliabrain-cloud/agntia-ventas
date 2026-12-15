import { z } from "zod";
import { MoneySchema, CurrencySchema, QuantitySchema, RoundingPolicySchema } from "@agntia-ventas/contracts";
import { computeQuote, assertDiscountWithinMandate } from "./pricing.ts";
import { contentHash } from "./commercial.ts";

const ref = z.string().trim().min(1).max(200);
const date = z.string().datetime({ offset: true });
const rate = z.number().int().min(0).max(10000);
const money = MoneySchema.refine(m => !m.amount.startsWith("-"), "negative money");
const product = z.strictObject({id:ref, tenantId:ref, catalogVersion:ref, validUntil:date, stockAt:date, deliveryAssertion:ref.optional()});
const price = z.strictObject({productRef:ref, unitPrice:money, effectiveFrom:date, effectiveTo:date.optional()});
const mandate = z.strictObject({id:ref, maxRateBasisPoints:rate, maxAmount:money.optional(), scope:z.literal("order"), expiresAt:date});
export const quoteSnapshotSchema = z.strictObject({
  tenantId:ref, catalogVersion:ref, now:date,
  priceBook:z.strictObject({id:ref,tenantId:ref,version:ref,currency:CurrencySchema,entries:z.array(price).min(1).max(10000)}),
  products:z.array(product).min(1).max(10000),
  lines:z.array(z.strictObject({productRef:ref,quantity:QuantitySchema.refine(q=>/[1-9]/.test(q),"zero quantity"),discountBasisPoints:rate.optional()})).min(1).max(1000),
  taxRules:z.array(z.strictObject({productRef:ref,rateBasisPoints:rate,sourceRef:ref})).min(1).max(10000),
  policy:RoundingPolicySchema, orderDiscountBasisPoints:rate.optional(), discountMandate:mandate.optional(),
});

/** Pure calculation only. Authority and snapshot freshness at admission belong to the host. */
export async function calculate(raw:unknown) {
  const {catalogVersion,discountMandate,...request}=quoteSnapshotSchema.parse(raw);
  if(request.products.some(p=>p.tenantId!==request.tenantId || p.catalogVersion!==catalogVersion)) throw Error("SALES_CATALOG_SCOPE_MISMATCH");
  // Enforce the same invariant for every consumer, including the parent's
  // existing approved-snapshot adapter (which calls calculate directly).
  if(request.products.some(p=>Date.parse(p.stockAt)>Date.parse(request.now))) throw Error("SALES_QUOTE_FUTURE_STOCK");
  const discounted=(request.orderDiscountBasisPoints??0)>0 || request.lines.some(l=>(l.discountBasisPoints??0)>0);
  if(discounted && !discountMandate) throw Error("SALES_DISCOUNT_MANDATE_REQUIRED");
  // Existing CPQ applies order discount after line tax; reject that ambiguous policy
  // until a versioned tax allocation contract is supplied.
  if((request.orderDiscountBasisPoints??0)>0) throw Error("SALES_ORDER_DISCOUNT_TAX_POLICY_REQUIRED");
  const totals=computeQuote(request);
  if(discountMandate) assertDiscountWithinMandate({quote:totals,mandate:discountMandate,now:request.now});
  const result={status:"draft" as const,tenantId:request.tenantId,catalogVersion,totals,
    snapshotHash:contentHash(JSON.parse(JSON.stringify(raw))),mandateRef:discountMandate?.id??null};
  return {...result,hash:contentHash(JSON.parse(JSON.stringify(result)))};
}
