import { randomUUID, createHash } from 'node:crypto';

const registry = new Map();
const definitions = {
  bollinger: { name: 'BOTGACH Bollinger Bands', category: 'volatility', params: { period: 20, multiplier: 2 }, outputs: ['upper','middle','lower'], warmupBars: 20, summary: 'Rolling SMA with population standard deviation bands.' },
  donchian: { name: 'BOTGACH Donchian Channel', category: 'volatility', params: { period: 20 }, outputs: ['upper','middle','lower'], warmupBars: 20, summary: 'Rolling highest high, lowest low and midpoint.' },
  stochastic: { name: 'BOTGACH Stochastic', category: 'momentum', params: { period: 14, smooth: 3 }, outputs: ['k','d'], warmupBars: 16, summary: 'Close location within rolling high-low range.' },
  cci: { name: 'BOTGACH CCI', category: 'momentum', params: { period: 20 }, outputs: ['cci'], warmupBars: 20, summary: 'Typical-price deviation normalized by mean absolute deviation.' },
  williamsr: { name: 'BOTGACH Williams %R', category: 'momentum', params: { period: 14 }, outputs: ['williamsR'], warmupBars: 14, summary: 'Close location in rolling high-low range.' },
  obv: { name: 'BOTGACH On-Balance Volume', category: 'volume', params: {}, outputs: ['obv'], warmupBars: 1, summary: 'Signed cumulative volume based on close-to-close direction.' },
  mfi: { name: 'BOTGACH Money Flow Index', category: 'volume', params: { period: 14 }, outputs: ['mfi'], warmupBars: 15, summary: 'Positive and negative typical-price money flow ratio.' },
  supertrend: { name: 'BOTGACH Supertrend', category: 'trend', params: { period: 10, multiplier: 3 }, outputs: ['supertrend','direction'], warmupBars: 10, summary: 'ATR-based trailing trend bands; BOTGACH implementation.' }
};

const mean = a => a.reduce((s,v)=>s+v,0)/a.length;
const sma = (a,p) => a.map((_,i)=>i+1<p?null:mean(a.slice(i+1-p,i+1)));
const rolling = (a,p,fn) => a.map((_,i)=>i+1<p?null:fn(a.slice(i+1-p,i+1)));
export function calculateIndicator(id, candles, params = {}) {
  if (!Array.isArray(candles) || candles.length < 2) throw new Error('OHLCV candles required');
  const d = definitions[id]; if (!d) throw Object.assign(new Error('Unknown indicator template'),{status:404});
  const p = {...d.params,...params};
  for (const [k,v] of Object.entries(p)) if (!Number.isFinite(v) || v<=0 || v>500) throw Object.assign(new Error('Invalid parameter: '+k),{status:400});
  const high=candles.map(c=>+c.high), low=candles.map(c=>+c.low), close=candles.map(c=>+c.close), volume=candles.map(c=>+c.volume||0);
  let output={};
  if(id==='bollinger'){
    const mid=sma(close,p.period);
    const sd=rolling(close,p.period,a=>Math.sqrt(mean(a.map(x=>(x-mean(a))**2))));
    output={middle:mid,upper:mid.map((v,i)=>v==null?null:v+p.multiplier*sd[i]),lower:mid.map((v,i)=>v==null?null:v-p.multiplier*sd[i])};
  } else if(id==='donchian'){
    const hh=rolling(high,p.period,a=>Math.max(...a)), ll=rolling(low,p.period,a=>Math.min(...a));
    output={upper:hh,lower:ll,middle:hh.map((v,i)=>v==null?null:(v+ll[i])/2)};
  } else if(id==='stochastic'){
    const hh=rolling(high,p.period,a=>Math.max(...a)),ll=rolling(low,p.period,a=>Math.min(...a));
    const k=close.map((v,i)=>hh[i]==null||hh[i]===ll[i]?null:100*(v-ll[i])/(hh[i]-ll[i]));
    const valid=k.map(v=>v==null?0:v), dline=sma(valid,p.smooth);
    output={k,d:dline.map((v,i)=>k[i]==null?null:v)};
  } else if(id==='williamsr'){
    const hh=rolling(high,p.period,a=>Math.max(...a)),ll=rolling(low,p.period,a=>Math.min(...a));
    output={williamsR:close.map((v,i)=>hh[i]==null||hh[i]===ll[i]?null:-100*(hh[i]-v)/(hh[i]-ll[i]))};
  } else if(id==='cci'){
    const tp=candles.map(c=>(+c.high + +c.low + +c.close)/3);
    output={cci:rolling(tp,p.period,a=>{const m=mean(a),md=mean(a.map(x=>Math.abs(x-m)));return md===0?0:(a.at(-1)-m)/(0.015*md);})};
  } else if(id==='obv'){
    let total=0; output={obv:close.map((v,i)=>{if(i && v>close[i-1])total+=volume[i];else if(i&&v<close[i-1])total-=volume[i];return total;})};
  } else if(id==='mfi'){
    const tp=candles.map(c=>(+c.high + +c.low + +c.close)/3), pos=[],neg=[];
    for(let i=0;i<tp.length;i++){const flow=tp[i]*volume[i];pos.push(i&&tp[i]>tp[i-1]?flow:0);neg.push(i&&tp[i]<tp[i-1]?flow:0);}
    output={mfi:close.map((_,i)=>{if(i<p.period)return null;const a=pos.slice(i-p.period+1,i+1).reduce((s,v)=>s+v,0),b=neg.slice(i-p.period+1,i+1).reduce((s,v)=>s+v,0);return b===0?100:100-100/(1+a/b);})};
  } else if(id==='supertrend'){
    const tr=candles.map((c,i)=>i?Math.max(c.high-c.low,Math.abs(c.high-candles[i-1].close),Math.abs(c.low-candles[i-1].close)):c.high-c.low);
    const atr=sma(tr,p.period), st=[],dir=[];let trend=1,prev=0;
    candles.forEach((c,i)=>{if(atr[i]==null){st.push(null);dir.push(null);return;}const mid=(c.high+c.low)/2,upper=mid+p.multiplier*atr[i],lower=mid-p.multiplier*atr[i];if(i&&c.close>prev)trend=1;else if(i&&c.close<prev)trend=-1;st.push(trend===1?lower:upper);dir.push(trend);prev=st[i];});
    output={supertrend:st,direction:dir};
  }
  return {id,name:d.name,category:d.category,params:p,outputs:output,warmupBars:d.warmupBars,implementation:'BOTGACH original formula implementation',repainting:false};
}
export function listIndicatorTemplates(){return Object.entries(definitions).map(([id,d])=>({id,...d,license:'BOTGACH original implementation',status:'template'}));}
export function createIndicatorDraft(spec){
  if(!spec||typeof spec!=='object'||!definitions[spec.template])throw Object.assign(new Error('Unsupported template. Choose a listed formula template.'),{status:400});
  const id=randomUUID(),body={id,template:spec.template,displayName:String(spec.displayName||definitions[spec.template].name).slice(0,80),params:{...definitions[spec.template].params,...(spec.params||{})},status:'draft',approvalRequired:true,liveExecution:false,createdAt:new Date().toISOString(),generationMode:'deterministic-approved-template'};
  const hash=createHash('sha256').update(JSON.stringify(body)).digest('hex');const draft={...body,implementationHash:hash,formulaSummary:definitions[spec.template].summary,sourcePolicy:'clean-room formula; no proprietary source copied'};
  registry.set(id,draft);return draft;
}
export function getDraft(id){return registry.get(id)||null;}
