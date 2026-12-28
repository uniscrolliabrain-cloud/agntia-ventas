import {describe,it,expect} from "vitest";
import {createSalesCapabilityPackage,SALES_QUOTE_CAPABILITY} from "./capability-package.ts";
const ctx={tenantId:"t1",actorId:"a1",idempotencyKey:"k1",signal:new AbortController().signal};
const snapshot=()=>({
 tenantId:"t1",catalogVersion:"c1",now:"2026-12-15T00:00:00Z",
 priceBook:{id:"pb1",tenantId:"t1",version:"p1",currency:"EUR",entries:[{productRef:"p",unitPrice:{amount:"100.00",currency:"EUR"},effectiveFrom:"2026-12-01T00:00:00Z"}]},
 products:[{id:"p",tenantId:"t1",catalogVersion:"c1",validUntil:"2027-01-01T00:00:00Z",stockAt:"2026-12-14T00:00:00Z"}],
 taxRules:[{productRef:"p",rateBasisPoints:2100,sourceRef:"tax1"}],
 policy:{rounding:"HALF_UP",exponent:2,policyVersion:"v1"}
});
const input={snapshotRef:"s1",lines:[{productRef:"p",quantity:"2"}]};
describe("C8 quote package",()=>{
 it("exposes exactly its declared executor",()=>{
  const p=createSalesCapabilityPackage({resolveQuote:async()=>snapshot()});
  expect(Object.keys(p.executors)).toEqual(p.manifest.capabilities.map(c=>c.id));
 });
 it("uses host prices and forwards actor context",async()=>{
  const p=createSalesCapabilityPackage({resolveQuote:async x=>{expect(x.actorId).toBe("a1");expect(x.snapshotRef).toBe("s1");return snapshot();}});
  const r=await p.executors[SALES_QUOTE_CAPABILITY](input,ctx);
  expect(r.output.totals.total.amount).toBe("242.00");expect(r.output.status).toBe("draft");
 });
 it("rejects model-supplied prices",async()=>{
  const p=createSalesCapabilityPackage({resolveQuote:async()=>snapshot()});
  await expect(p.executors[SALES_QUOTE_CAPABILITY]({...input,priceBook:{}},ctx)).rejects.toThrow();
 });
 it("rejects foreign tenant and mandate substitution",async()=>{
  const p=createSalesCapabilityPackage({resolveQuote:async()=>({...snapshot(),tenantId:"t2"})});
  await expect(p.executors[SALES_QUOTE_CAPABILITY](input,ctx)).rejects.toThrow("SALES_QUOTE_TENANT_MISMATCH");
  const q=createSalesCapabilityPackage({resolveQuote:async()=>snapshot()});
  await expect(q.executors[SALES_QUOTE_CAPABILITY]({...input,discountMandateRef:"m1"},ctx)).rejects.toThrow("SALES_QUOTE_MANDATE_MISMATCH");
 });
 it("lets host reject unauthorized requested products and quantities",async()=>{
  const p=createSalesCapabilityPackage({resolveQuote:async req=>{
    expect(req.lines).toEqual(input.lines);
    throw Error("HOST_RESOURCE_DENIED");
  }});
  await expect(p.executors[SALES_QUOTE_CAPABILITY](input,ctx)).rejects.toThrow("HOST_RESOURCE_DENIED");
 });
 it("cancels before resolution",async()=>{
  const c=new AbortController();c.abort();
  const p=createSalesCapabilityPackage({resolveQuote:async()=>{throw Error("unexpected lookup");}});
  await expect(p.executors[SALES_QUOTE_CAPABILITY](input,{...ctx,signal:c.signal})).rejects.toThrow();
 });
});
