import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateIndicator,listIndicatorTemplates,createIndicatorDraft,getDraft} from '../src/services/indicatorLab.js';
const candles=Array.from({length:40},(_,i)=>({open:100+i,high:102+i,low:99+i,close:101+i,volume:100+i}));
test('lists all original indicator templates',()=>assert.equal(listIndicatorTemplates().length,8));
test('calculates each template with aligned output arrays',()=>{
  for(const {id} of listIndicatorTemplates()){
    const result=calculateIndicator(id,candles);
    for(const values of Object.values(result.outputs))assert.equal(values.length,candles.length,id+' output length');
  }
});
test('Bollinger bands enclose the middle line after warmup',()=>{
  const r=calculateIndicator('bollinger',candles);
  assert.ok(r.outputs.upper[25]>r.outputs.middle[25]);
  assert.ok(r.outputs.lower[25]<r.outputs.middle[25]);
});
test('Stochastic remains null until a full smoothing window exists',()=>{
  const r=calculateIndicator('stochastic',candles);
  assert.equal(r.outputs.d[13],null);
  assert.notEqual(r.outputs.d[15],null);
});
test('rejects malformed candles and invalid parameters',()=>{
  assert.throws(()=>calculateIndicator('rsi',candles),/Unknown indicator/);
  assert.throws(()=>calculateIndicator('cci',[{open:1,high:2,low:0,close:1,volume:1}]),/2 to 5000/);
  assert.throws(()=>calculateIndicator('cci',candles,{period:2.5}),/integer/);
});
test('drafts are approval-gated and never enable live execution',()=>{
  const draft=createIndicatorDraft({template:'supertrend'});
  assert.equal(draft.status,'draft');assert.equal(draft.approvalRequired,true);assert.equal(draft.liveExecution,false);
  assert.equal(getDraft(draft.id).implementationHash,draft.implementationHash);
});
