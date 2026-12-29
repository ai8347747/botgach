import { randomUUID, createHash } from 'node:crypto';

const registry = new Map();
const definitions = {
  bollinger:{name:'BOTGACH Bollinger Bands',category:'volatility',params:{period:20,multiplier:2},outputs:['upper','middle','lower'],warmupBars:20,summary:'Rolling SMA with population standard-deviation bands.'},
  donchian:{name:'BOTGACH Donchian Channel',category:'volatility',params:{period:20},outputs:['upper','middle','lower'],warmupBars:20,summary:'Rolling highest high, lowest low and midpoint.'},
  stochastic:{name:'BOTGACH Stochastic',category:'momentum',params:{period:14,smooth:3},outputs:['k','d'],warmupBars:16,summary:'Close location within the rolling high-low range.'},
  cci:{name:'BOTGACH CCI',category:'momentum',params:{period:20},outputs:['cci'],warmupBars:20,summary:'Typical-price deviation normalized by mean absolute deviation.'},
  williamsr:{name:'BOTGACH Williams %R',category:'momentum',params:{period:14},outputs:['williamsR'],warmupBars:14,summary:'Close location in the rolling high-low range.'},
  obv:{name:'BOTGACH On-Balance Volume',category:'volume',params:{},outputs:['obv'],warmupBars:1,summary:'Signed cumulative volume from close-to-close direction.'},
  mfi:{name:'BOTGACH Money Flow Index',category:'volume',params:{period:14},outputs:['mfi'],warmupBars:15,summary:'Positive and negative typical-price money-flow ratio.'},
  supertrend:{name:'BOTGACH Supertrend',category:'trend',params:{period:10,multiplier:3},outputs:['supertrend','direction'],warmupBars:10,summary:'ATR-based trailing trend bands; BOTGACH clean-room implementation.'}
};
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const sma=(a,p)=>a.map((_,i)=>i+1<p?null:mean(a.slice(i+1-p,i+1)));
const rolling=(a,p,fn)=>a.map((_,i)=>i+1<p?null:fn(a.slice(i+1-p,i+1)));
function validateCandles(candles){
  if(!Array.isArray(candles)||candles.length<2||candles.length>5000)throw Object.assign(new Error('candles must be an array containing 2 to 5000 OHLCV rows'),{status:400});
  for(let i=0;i<candles.length;i++){
    const c=candles[i];
    if(!c||!['open','high','low','close','volume'].every(k=>Number.isFinite(Number(c[k]))))throw Object.assign(new Error('Invalid OHLCV candle at index '+i),{status:400});
    const o=+c.open,h=+c.high,l=+c.low,cl=+c.close,v=+c.volume;
    if(o<=0||h<=0||l<=0||cl<=0||v<0||h<Math.max(o,l,cl)||l>Math.min(o,h,cl))throw Object.assign(new Error('Inconsistent OHLCV values at index '+i),{status:400});
  }
}
function normalizeParams(def,params){
  const supplied=params||{};
  for(const k of Object.keys(supplied)) if(!(k in def.params)) throw Object.assign(new Error('Unsupported parameter: '+k),{status:400});
  const p={...def.params,...supplied};
  for(const [k,v] of Object.entries(p)){
    if(!Number.isFinite(v)||v<=0||v>500)throw Object.assign(new Error('Invalid parameter: '+k),{status:400});
    if(['period','smooth'].includes(k)&&!Number.isInteger(v))throw Object.assign(new Error(k+' must be an integer'),{status:400});
  }
  if(p.period&&p.period<2)throw Object.assign(new Error('period must be at least 2'),{status:400});
  return p;
}
export function calculateIndicator(id,candles,params={}){
  validateCandles(candles);
  const def=definitions[id];if(!def)throw Object.assign(new Error('Unknown indicator template'),{status:404});
  const p=normalizeParams(def,params);
  const high=candles.map(c=>+c.high),low=candles.map(c=>+c.low),close=candles.map(c=>+c.close),volume=candles.map(c=>+c.volume);
  let outputs={};
  if(id==='bollinger'){
    const middle=sma(close,p.period),sd=rolling(close,p.period,a=>{const m=mean(a);return Math.sqrt(mean(a.map(x=>(x-m)**2)));});
    outputs={middle,upper:middle.map((v,i)=>v==null?null:v+p.multiplier*sd[i]),lower:middle.map((v,i)=>v==null?null:v-p.multiplier*sd[i])};
  }else if(id==='donchian'){
    const upper=rolling(high,p.period,a=>Math.max(...a)),lower=rolling(low,p.period,a=>Math.min(...a));
    outputs={upper,lower,middle:upper.map((v,i)=>v==null?null:(v+lower[i])/2)};
  }else if(id==='stochastic'){
    const hh=rolling(high,p.period,a=>Math.max(...a)),ll=rolling(low,p.period,a=>Math.min(...a));
    const k=close.map((v,i)=>hh[i]==null||hh[i]===ll[i]?null:100*(v-ll[i])/(hh[i]-ll[i]));
    const d=k.map((v,i)=>{const w=k.slice(Math.max(0,i-p.smooth+1),i+1);return w.length<p.smooth||w.some(x=>x==null)?null:mean(w);});
    outputs={k,d};
  }else if(id==='williamsr'){
    const hh=rolling(high,p.period,a=>Math.max(...a)),ll=rolling(low,p.period,a=>Math.min(...a));
    outputs={williamsR:close.map((v,i)=>hh[i]==null||hh[i]===ll[i]?null:-100*(hh[i]-v)/(hh[i]-ll[i]))};
  }else if(id==='cci'){
    const tp=candles.map(c=>(+c.high + +c.low + +c.close)/3);
    outputs={cci:rolling(tp,p.period,a=>{const m=mean(a),md=mean(a.map(x=>Math.abs(x-m)));return md===0?0:(a.at(-1)-m)/(0.015*md);})};
  }else if(id==='obv'){
    let total=0;outputs={obv:close.map((v,i)=>{if(i&&v>close[i-1])total+=volume[i];else if(i&&v<close[i-1])total-=volume[i];return total;})};
  }else if(id==='mfi'){
    const tp=candles.map(c=>(+c.high + +c.low + +c.close)/3),pos=[],neg=[];
    for(let i=0;i<tp.length;i++){const flow=tp[i]*volume[i];pos.push(i&&tp[i]>tp[i-1]?flow:0);neg.push(i&&tp[i]<tp[i-1]?flow:0);}
    outputs={mfi:close.map((_,i)=>{if(i<p.period)return null;const start=i-p.period+1,a=pos.slice(start,i+1).reduce((s,v)=>s+v,0),b=neg.slice(start,i+1).reduce((s,v)=>s+v,0);return a===0&&b===0?50:b===0?100:a===0?0:100-100/(1+a/b);})};
  }else if(id==='supertrend'){
    const tr=candles.map((c,i)=>i?Math.max(+c.high- +c.low,Math.abs(+c.high- +candles[i-1].close),Math.abs(+c.low- +candles[i-1].close)):+c.high- +c.low);
    const atr=Array(candles.length).fill(null);
    if(candles.length>=p.period){atr[p.period-1]=mean(tr.slice(0,p.period));for(let i=p.period;i<tr.length;i++)atr[i]=(atr[i-1]*(p.period-1)+tr[i])/p.period;}
    const st=Array(candles.length).fill(null),direction=Array(candles.length).fill(null),finalUpper=Array(candles.length).fill(null),finalLower=Array(candles.length).fill(null);
    for(let i=p.period-1;i<candles.length;i++){
      const mid=(high[i]+low[i])/2,basicUpper=mid+p.multiplier*atr[i],basicLower=mid-p.multiplier*atr[i];
      finalUpper[i]=i===p.period-1?basicUpper:(basicUpper<finalUpper[i-1]||close[i-1]>finalUpper[i-1]?basicUpper:finalUpper[i-1]);
      finalLower[i]=i===p.period-1?basicLower:(basicLower>finalLower[i-1]||close[i-1]<finalLower[i-1]?basicLower:finalLower[i-1]);
      if(i===p.period-1)direction[i]=1;
      else if(direction[i-1]===-1)direction[i]=close[i]>finalUpper[i]?1:-1;
      else direction[i]=close[i]<finalLower[i]?-1:1;
      st[i]=direction[i]===1?finalLower[i]:finalUpper[i];
    }
    outputs={supertrend:st,direction};
  }
  return {id,name:def.name,category:def.category,params:p,outputs,warmupBars:def.warmupBars,implementation:'BOTGACH original formula implementation',repainting:false};
}
export function listIndicatorTemplates(){return Object.entries(definitions).map(([id,d])=>({id,...d,license:'BOTGACH original implementation',status:'template'}));}
export function createIndicatorDraft(spec){
  if(!spec||typeof spec!=='object'||!definitions[spec.template])throw Object.assign(new Error('Unsupported template. Choose a listed formula template.'),{status:400});
  const def=definitions[spec.template],params=normalizeParams(def,spec.params);
  const body={id:randomUUID(),template:spec.template,displayName:String(spec.displayName||def.name).slice(0,80),params,status:'draft',approvalRequired:true,liveExecution:false,createdAt:new Date().toISOString(),generationMode:'deterministic-approved-template'};
  const draft={...body,implementationHash:createHash('sha256').update(JSON.stringify(body)).digest('hex'),formulaSummary:def.summary,sourcePolicy:'clean-room formula; no proprietary source copied'};
  registry.set(draft.id,draft);return draft;
}
export function getDraft(id){return registry.get(id)||null;}
