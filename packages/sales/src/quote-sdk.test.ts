import { describe,it,expect } from "vitest";
import { calculate } from "./quote-sdk.ts";
const fixture=()=>({
 tenantId:"t1",catalogVersion:"c1",now:"2026-12-13T12:00:00Z",
 priceBook:{id:"pb1",tenantId:"t1",version:"p1",currency:"EUR",entries:[{productRef:"p",unitPrice:{amount:"100.00",currency:"EUR"},effectiveFrom:"2026-12-01T00:00:00Z"}]},
 products:[{id:"p",tenantId:"t1",catalogVersion:"c1",validUntil:"2027-01-01T00:00:00Z",stockAt:"2026-12-13T00:00:00Z"}],
 lines:[{productRef:"p",quantity:"2",discountBasisPoints:0}],
 taxRules:[{productRef:"p",rateBasisPoints:2100,sourceRef:"tax1"}],
 policy:{rounding:"HALF_UP",exponent:2,policyVersion:"v1"}
});
describe("governed quote SDK",()=>{
 it("returns a repeatable draft and exact totals",async()=>{
  const a=await calculate(fixture());expect(a).toEqual(await calculate(fixture()));
  expect(a.totals.total.amount).toBe("242.00");expect(a.catalogVersion).toBe("c1");
  expect(a.hash).toMatch(/^sha256:[a-f0-9]{64}$/);
 });
 it("rejects foreign tenant and zero quantity",async()=>{
  const a=fixture();a.products[0]!.tenantId="t2";await expect(calculate(a)).rejects.toThrow();
  const b=fixture();b.lines[0]!.quantity="0";await expect(calculate(b)).rejects.toThrow();
 });
 it("requires a discount mandate",async()=>{
  const a=fixture();a.lines[0]!.discountBasisPoints=500;await expect(calculate(a)).rejects.toThrow("SALES_DISCOUNT_MANDATE_REQUIRED");
  const b=await calculate({...a,discountMandate:{id:"m1",scope:"order",maxRateBasisPoints:500,expiresAt:"2027-01-01T00:00:00Z"}});
  expect(b.totals.total.amount).toBe("229.90");
 });
 it("rejects future stock assertions even through direct SDK consumption",async()=>{
  const a=fixture();a.products[0]!.stockAt="2026-12-14T00:00:00Z";
  await expect(calculate(a)).rejects.toThrow("SALES_QUOTE_FUTURE_STOCK");
 });
 it("rejects expired and excessive discount mandates",async()=>{
  const a=fixture();a.lines[0]!.discountBasisPoints=500;
  const mandate={id:"m1",scope:"order",maxRateBasisPoints:400,expiresAt:"2027-01-01T00:00:00Z"};
  await expect(calculate({...a,discountMandate:mandate})).rejects.toThrow();
  await expect(calculate({...a,discountMandate:{...mandate,maxRateBasisPoints:500,expiresAt:a.now}})).rejects.toThrow();
 });
 it("rejects injected effects and expired prices",async()=>{
  await expect(calculate({...fixture(),send:true})).rejects.toThrow();
  const a=fixture();a.products[0]!.validUntil="2026-12-01T00:00:00Z";await expect(calculate(a)).rejects.toThrow();
 });
});
