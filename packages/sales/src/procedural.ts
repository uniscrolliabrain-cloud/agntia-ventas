import {z} from "zod";
import type {Stage} from "./models.ts";
const ref=z.string().trim().min(1).max(256);
const stages=["discovered","accepted","qualified","proposal_draft","in_review","approved_to_send","sent","negotiating","won_unverified","won_verified","lost","opted_out","reconciliation_required"] as const satisfies readonly Stage[];
export const salesBriefSchema=z.object({opportunityRef:ref,stage:z.enum(stages),version:z.number().int().nonnegative(),facts:z.array(z.object({kind:z.enum(["need","budget","deadline","decision_process","scope"]),statement:z.string().trim().min(1).max(2000),sourceRef:ref}).strict()).max(100)}).strict();
export function prepareSalesBrief(raw:unknown){
 const b=salesBriefSchema.parse(raw);
 const missing=["need","budget","deadline","decision_process","scope"].filter(k=>!b.facts.some(f=>f.kind===k));
 const blocked=["opted_out","lost","reconciliation_required","won_unverified","won_verified"].includes(b.stage);
 return {...b,missing,phase:blocked?"blocked_explanation":missing.length?"discovery":"recommendation",draftOnly:true as const,authorizesContact:false as const};
}
export const salesPresentationSchema=z.object({stage:z.enum(stages),verifiedReceiptRef:ref.optional()}).strict();
export function salesPresentation(raw:unknown){
 const x=salesPresentationSchema.parse(raw);
 if(x.stage==="won_verified"&&x.verifiedReceiptRef)return {phase:"result_explanation",claim:"verified_sale"} as const;
 if(x.stage==="sent"&&x.verifiedReceiptRef)return {phase:"result_explanation",claim:"verified_delivery"} as const;
 if(["won_verified","won_unverified","sent","reconciliation_required","opted_out"].includes(x.stage))return {phase:"blocked_explanation",claim:"no_confirmed_result"} as const;
 return {phase:"explanation",claim:"recorded_stage_only"} as const;
}
