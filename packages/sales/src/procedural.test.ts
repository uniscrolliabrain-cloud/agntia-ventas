import {describe,it,expect} from "vitest";
import {prepareSalesBrief,salesPresentation} from "./procedural.ts";
describe("commercial procedural preparation",()=>{
 it("missing facts do not authorize outreach",()=>{const r=prepareSalesBrief({opportunityRef:"o1",stage:"qualified",version:1,facts:[]});expect(r.missing).toHaveLength(5);expect(r.authorizesContact).toBe(false);});
 it("opt out blocks recommendations",()=>expect(prepareSalesBrief({opportunityRef:"o1",stage:"opted_out",version:1,facts:[]}).phase).toBe("blocked_explanation"));
 it("unverified sale cannot become confirmed",()=>{expect(salesPresentation({stage:"won_unverified",verifiedReceiptRef:"r"}).claim).toBe("no_confirmed_result");expect(salesPresentation({stage:"won_verified"}).claim).toBe("no_confirmed_result");});
 it("verified stage and receipt required",()=>expect(salesPresentation({stage:"won_verified",verifiedReceiptRef:"r"}).claim).toBe("verified_sale"));
 it("rejects injected authority",()=>expect(()=>salesPresentation({stage:"sent",authorized:true})).toThrow());
});
