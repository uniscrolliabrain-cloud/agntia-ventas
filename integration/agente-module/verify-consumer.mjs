import assert from 'node:assert/strict'
import { calculate, createSalesCapabilityPackage, SALES_QUOTE_CAPABILITY, prepareVerifiedSalesBrief, prepareVerifiedSalesPresentation } from '@agntia-ventas/sales'
import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

const [directory, sourceCommit, receiptPath] = process.argv.slice(2)
assert.match(sourceCommit ?? '', /^[a-f0-9]{40}$/)
const snapshot = {
  tenantId:'t1',catalogVersion:'c1',now:'2026-12-15T12:00:00Z',
  priceBook:{id:'pb1',tenantId:'t1',version:'p1',currency:'EUR',entries:[{productRef:'p',unitPrice:{amount:'100.00',currency:'EUR'},effectiveFrom:'2026-12-01T00:00:00Z'}]},
  products:[{id:'p',tenantId:'t1',catalogVersion:'c1',validUntil:'2027-01-01T00:00:00Z',stockAt:'2026-12-15T00:00:00Z'}],
  taxRules:[{productRef:'p',rateBasisPoints:2100,sourceRef:'tax1'}],
  policy:{rounding:'HALF_UP',exponent:2,policyVersion:'v1'}
}
const lines=[{productRef:'p',quantity:'2'}]
const ctx={tenantId:'t1',actorId:'a1',idempotencyKey:'k1',signal:new AbortController().signal}
const pkg=createSalesCapabilityPackage({resolveQuote:async req=>{
  assert.equal(req.tenantId,ctx.tenantId);assert.equal(req.actorId,ctx.actorId);
  assert.equal(req.snapshotRef,'s1');return snapshot
}})
assert.deepEqual(Object.keys(pkg.executors),pkg.manifest.capabilities.map(c=>c.id))
const execute=pkg.executors[SALES_QUOTE_CAPABILITY]
const result=await execute({snapshotRef:'s1',lines},ctx)
assert.equal(result.output.totals.total.amount,'242.00')
assert.deepEqual(result.output,await calculate({...snapshot,lines}))
await assert.rejects(execute({snapshotRef:'s1',lines,priceBook:{}},ctx))
const port={
  source:async()=>({sourceRef:'s1',tenantId:'t1',opportunityRef:'o1',version:1,validUntil:'2027-01-01T00:00:00Z',statements:['Website']}),
  receipt:async()=>({receiptRef:'r1',tenantId:'t1',opportunityRef:'o1',version:1,outcome:'confirmed',kind:'sale'})
}
const evidenceCtx={...ctx,now:snapshot.now}
const brief={opportunityRef:'o1',stage:'qualified',version:1,facts:[{kind:'need',statement:'Website',sourceRef:'s1'}]}
assert.equal((await prepareVerifiedSalesBrief(brief,evidenceCtx,port)).authorizesContact,false)
await assert.rejects(prepareVerifiedSalesBrief({...brief,opportunityRef:'other'},evidenceCtx,port))
assert.equal((await prepareVerifiedSalesPresentation({opportunityRef:'o1',version:1,stage:'won_verified',verifiedReceiptRef:'r1'},evidenceCtx,port)).claim,'verified_sale')
// Exercise the exact SDK entry used by the parent's immutable-snapshot adapter.
const discounted={...snapshot,lines:[{productRef:'p',quantity:'2',discountBasisPoints:500}],discountMandate:{id:'m1',scope:'order',maxRateBasisPoints:500,expiresAt:'2027-01-01T00:00:00Z'}}
const approvedDraft=await calculate(discounted)
assert.equal(approvedDraft.totals.total.amount,'229.90')
assert.equal(approvedDraft.status,'draft')
await assert.rejects(calculate({...discounted,discountMandate:{...discounted.discountMandate,expiresAt:snapshot.now}}))
await assert.rejects(calculate({...discounted,discountMandate:{...discounted.discountMandate,maxRateBasisPoints:400}}))
await assert.rejects(calculate({...snapshot,lines,products:snapshot.products.map(p=>({...p,stockAt:'2026-12-16T00:00:00Z'}))}))
await assert.rejects(calculate({...snapshot,lines,taxRules:[]}))
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const files=[]
for(const name of ['contracts','domain','sales']){
  const file='agntia-ventas-'+name+'-0.1.0.tgz'
  files.push({package:'@agntia-ventas/'+name,version:'0.1.0',file,sha256:hash(await readFile(join(directory,file)))})
}
const receipt={sourceCommit,files,approvedSnapshotConsumer:'PASS',approvedDraftHash:approvedDraft.hash,capabilityId:SALES_QUOTE_CAPABILITY,contractSha256:hash(JSON.stringify(pkg.manifest)),consumer:'PASS',hostIntegration:'NOT_RUN',quoteHash:result.output.hash}
await writeFile(receiptPath,JSON.stringify(receipt,null,2)+'\n',{flag:'wx'})
console.log('PACKED_GOVERNED_SALES_PASS',receipt)
