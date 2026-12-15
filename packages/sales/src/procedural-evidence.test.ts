import { describe, it, expect } from "vitest";
import { prepareVerifiedSalesBrief, prepareVerifiedSalesPresentation } from "./procedural-evidence.ts";
const ctx = { tenantId:"t1", now:"2026-12-15T00:00:00Z", signal:new AbortController().signal };
const brief = { opportunityRef:"o1", version:1, stage:"qualified", facts:[{kind:"need",statement:"Website",sourceRef:"s1"}] };
const source = {sourceRef:"s1",tenantId:"t1",opportunityRef:"o1",version:1,validUntil:"2026-12-16T00:00:00Z",statements:["Website"]};
const receipt = {receiptRef:"r1",tenantId:"t1",opportunityRef:"o1",version:1,outcome:"confirmed",kind:"sale"};
const port = {source:async()=>source,receipt:async()=>receipt};
describe("host-resolved sales evidence",()=>{
  it("accepts supported facts",async()=>expect((await prepareVerifiedSalesBrief(brief,ctx,port)).facts).toHaveLength(1));
  it("rejects foreign tenant",async()=>expect(prepareVerifiedSalesBrief(brief,ctx,{...port,source:async()=>({...source,tenantId:"t2"})})).rejects.toThrow("SALES_BRIEF_EVIDENCE_MISMATCH"));
  it("rejects expired evidence",async()=>expect(prepareVerifiedSalesBrief(brief,ctx,{...port,source:async()=>({...source,validUntil:ctx.now})})).rejects.toThrow("SALES_BRIEF_EVIDENCE_MISMATCH"));
  it("rejects invented statement",async()=>expect(prepareVerifiedSalesBrief({...brief,facts:[{...brief.facts[0],statement:"Invented"}]},ctx,port)).rejects.toThrow("SALES_BRIEF_EVIDENCE_MISMATCH"));
  it("requires a matching receipt",async()=>{
    const input={opportunityRef:"o1",version:1,stage:"won_verified",verifiedReceiptRef:"r1"};
    expect((await prepareVerifiedSalesPresentation(input,ctx,port)).claim).toBe("verified_sale");
    await expect(prepareVerifiedSalesPresentation(input,ctx,{...port,receipt:async()=>({...receipt,opportunityRef:"other"})})).rejects.toThrow("SALES_PRESENTATION_EVIDENCE_MISMATCH");
  });
});
