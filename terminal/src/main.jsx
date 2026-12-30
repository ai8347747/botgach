import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const S = {
 app:{minHeight:'100vh',background:'#080d16',color:'#e5edf8',fontFamily:'Inter,system-ui,Arial,sans-serif'},
 top:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,padding:'14px 18px',borderBottom:'1px solid #1b2a40',position:'sticky',top:0,background:'#0b1220',zIndex:2},
 brand:{fontSize:20,fontWeight:800,letterSpacing:1,color:'#19c79a'},muted:{color:'#8fa1b8',fontSize:12},
 row:{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap'},nav:{display:'flex',gap:8,padding:'12px 16px',overflowX:'auto',borderBottom:'1px solid #1b2a40'},
 button:{background:'#111d2e',border:'1px solid #26364d',color:'#cbd8e8',borderRadius:8,padding:'10px 14px',fontWeight:600},
 active:{background:'#12372f',border:'1px solid #19c79a',color:'#48e0b5'},main:{padding:16,maxWidth:1400,margin:'0 auto'},
 grid:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:12},card:{background:'#0d1726',border:'1px solid #1b2a40',borderRadius:12,padding:16,minWidth:0},
 label:{fontSize:11,color:'#8295ad',letterSpacing:1},value:{fontSize:24,fontWeight:750,marginTop:8,overflowWrap:'anywhere'},
 positive:{color:'#19c79a'},negative:{color:'#f05b72'},panel:{background:'#0d1726',border:'1px solid #1b2a40',borderRadius:12,padding:16,marginTop:14},
 table:{width:'100%',borderCollapse:'collapse',fontSize:13},cell:{padding:'10px 8px',borderBottom:'1px solid #1b2a40',textAlign:'left'}
};
const intervalMap={'1m':'1','5m':'5','15m':'15','30m':'30','1h':'60','4h':'240','1d':'D'};
const fmt=v=>{const n=Number(v);return Number.isFinite(n)?n.toLocaleString(undefined,{maximumFractionDigits:4}):'—';};
async function getJson(url){const res=await fetch(url,{headers:{Accept:'application/json'}});if(!res.ok)throw new Error('Exchange API HTTP '+res.status);return res.json();}
async function loadMarket(exchange,symbol,interval){
 if(exchange==='binance'){
  const base='https://api.binance.com';
  const [t,d,k]=await Promise.all([
   getJson(base+'/api/v3/ticker/24hr?symbol='+encodeURIComponent(symbol)),
   getJson(base+'/api/v3/depth?symbol='+encodeURIComponent(symbol)+'&limit=12'),
   getJson(base+'/api/v3/klines?symbol='+encodeURIComponent(symbol)+'&interval='+encodeURIComponent(interval)+'&limit=100')
  ]);
  return {ticker:{lastPrice:t.lastPrice,priceChangePercent:t.priceChangePercent,highPrice:t.highPrice,lowPrice:t.lowPrice},
   bids:d.bids||[],asks:d.asks||[],candles:Array.isArray(k)?k.map(x=>({time:Number(x[0]),open:Number(x[1]),high:Number(x[2]),low:Number(x[3]),close:Number(x[4]),volume:Number(x[5])})):[]};
 }
 const base='https://api.bybit.com/v5/market';
 const [t,d,k]=await Promise.all([
  getJson(base+'/tickers?category=spot&symbol='+encodeURIComponent(symbol)),
  getJson(base+'/orderbook?category=spot&symbol='+encodeURIComponent(symbol)+'&limit=12'),
  getJson(base+'/kline?category=spot&symbol='+encodeURIComponent(symbol)+'&interval='+encodeURIComponent(intervalMap[interval]||'15')+'&limit=100')
 ]);
 const row=t.result&&t.result.list&&t.result.list[0];
 if(!row)throw new Error('Bybit ticker data unavailable for '+symbol);
 const book=d.result||{}, candles=k.result&&k.result.list||[];
 return {ticker:{lastPrice:row.lastPrice,priceChangePercent:row.price24hPcnt?Number(row.price24hPcnt)*100:0,highPrice:row.highPrice24h,lowPrice:row.lowPrice24h},
  bids:book.b||[],asks:book.a||[],candles:Array.isArray(candles)?candles.slice().reverse().map(x=>({time:Number(x[0]),open:Number(x[1]),high:Number(x[2]),low:Number(x[3]),close:Number(x[4]),volume:Number(x[5])})):[]};
}
function ema(values,period){if(values.length<period)return null;const k=2/(period+1);let v=values.slice(0,period).reduce((s,x)=>s+x,0)/period;for(const x of values.slice(period))v=x*k+v*(1-k);return v;}
function rsi(values,period=14){if(values.length<=period)return null;let gains=0,losses=0;for(let i=values.length-period;i<values.length;i++){const d=values[i]-values[i-1];if(d>0)gains+=d;else losses-=d;}if(losses===0)return 100;const rs=(gains/period)/(losses/period);return 100-100/(1+rs);}
function App(){
 const [symbol,setSymbol]=useState('BTCUSDT'),[exchange,setExchange]=useState('binance'),[interval,setIntervalValue]=useState('15m');
 const [page,setPage]=useState('Overview'),[status,setStatus]=useState('CONNECTING'),[ticker,setTicker]=useState(null),[book,setBook]=useState({bids:[],asks:[]}),[candles,setCandles]=useState([]),[message,setMessage]=useState('Connecting directly to public exchange APIs…');
 useEffect(()=>{let alive=true;let timer;
  async function refresh(){try{const d=await loadMarket(exchange,symbol,interval);if(!alive)return;setTicker(d.ticker);setBook({bids:d.bids,asks:d.asks});setCandles(d.candles);setStatus('LIVE');setMessage('Connected directly to '+exchange.toUpperCase()+' public market API. No backend server required.');}
   catch(e){if(alive){setStatus('OFFLINE');setMessage(String(e&&e.message||'Exchange connection unavailable. Check network or symbol.'));}}}
  refresh();timer=window.setInterval(refresh,15000);return()=>{alive=false;window.clearInterval(timer);};
 },[symbol,exchange,interval]);
 const last=ticker?Number(ticker.lastPrice||0):0,pct=ticker?Number(ticker.priceChangePercent||0):0;
 const nav=['Overview','AI Scanner','Chart','Screener','Indicators','Alerts','Replay'];
 const bids=book.bids,asks=book.asks;
 const closes=candles.map(x=>Number(x.close)).filter(x=>Number.isFinite(x)&&x>0);
 const low=closes.length?Math.min(...closes):0, high=closes.length?Math.max(...closes):0;
 const linePoints=closes.map((v,i)=>{const x=closes.length<2?0:i*600/(closes.length-1);const y=high===low?90:170-(v-low)/(high-low)*150;return x+','+y;}).join(' ');
 const ema20=ema(closes,20),ema50=ema(closes,50),rsi14=rsi(closes,14);
 const [scanRows,setScanRows]=useState([]);
 const [scanner,setScanner]=useState(null),[signals,setSignals]=useState([]),[scannerError,setScannerError]=useState('Scanner API is not connected. Public chart data remains available.');
 const apiBase=(import.meta.env.VITE_API_BASE_URL||'').replace(/\\/$/,'');
 useEffect(()=>{let alive=true;let timer;async function loadScanner(){try{const [s,g]=await Promise.all([getJson(apiBase+'/api/scanner/status'),getJson(apiBase+'/api/scanner/signals?limit=100')]);if(!alive)return;setScanner(s.data||null);setSignals(Array.isArray(g.data)?g.data:[]);setScannerError('');}catch(e){if(alive)setScannerError('Scanner backend unavailable. Configure VITE_API_BASE_URL to the deployed BOTGACH API; this Firebase page cannot run the 24/7 scanner by itself.');}}loadScanner();timer=window.setInterval(loadScanner,15000);return()=>{alive=false;window.clearInterval(timer);};},[apiBase]);
 async function runScanNow(){try{const d=await getJson(apiBase+'/api/scanner/scan-now');setScanner(d.data||scanner);const g=await getJson(apiBase+'/api/scanner/signals?limit=100');setSignals(Array.isArray(g.data)?g.data:[]);setScannerError('');}catch(e){setScannerError('Manual scan unavailable: '+String(e.message||e));}}
 useEffect(()=>{if(page!=='Screener')return;let alive=true;async function scan(){try{const symbols=['BTCUSDT','ETHUSDT','BNBUSDT','SOLUSDT'];const rows=await Promise.all(symbols.map(async s=>{if(exchange==='binance'){const d=await getJson('https://api.binance.com/api/v3/ticker/24hr?symbol='+s);return {symbol:s,last:d.lastPrice,change:d.priceChangePercent,high:d.highPrice,low:d.lowPrice};}const d=await getJson('https://api.bybit.com/v5/market/tickers?category=spot&symbol='+s);const t=d.result?.list?.[0];if(!t)throw new Error('Missing '+s);return {symbol:s,last:t.lastPrice,change:Number(t.price24hPcnt||0)*100,high:t.highPrice24h,low:t.lowPrice24h};}));if(alive)setScanRows(rows);}catch(e){if(alive)setScanRows([]);}}scan();const id=window.setInterval(scan,20000);return()=>{alive=false;window.clearInterval(id);};},[page,exchange]);
 return <div style={S.app}>
  <header style={S.top}><div><div style={S.brand}>BOTGACH</div><div style={S.muted}>TRADING TERMINAL · PAPER MODE</div></div><div style={S.row}><span style={{color:status==='LIVE'?'#19c79a':'#f0b84b',fontWeight:700}}>● {status}</span><button style={S.button} onClick={()=>window.location.reload()}>Refresh</button></div></header>
  <nav style={S.nav}>{nav.map(n=><button key={n} style={{...S.button,...(page===n?S.active:{})}} onClick={()=>setPage(n)}>{n}</button>)}</nav>
  <main style={S.main}>
   <div style={{...S.row,justifyContent:'space-between',marginBottom:14}}><div><h1 style={{fontSize:24,margin:'4px 0'}}>{page==='Overview'?'Market Overview':page}</h1><div style={S.muted}>Public exchange market data · Automated execution disabled</div></div><div style={S.row}><select style={S.button} value={symbol} onChange={e=>setSymbol(e.target.value)}><option>BTCUSDT</option><option>ETHUSDT</option><option>BNBUSDT</option><option>SOLUSDT</option></select><select style={S.button} value={exchange} onChange={e=>setExchange(e.target.value)}><option value="binance">Binance</option><option value="bybit">Bybit</option></select><select style={S.button} value={interval} onChange={e=>setIntervalValue(e.target.value)}>{['1m','5m','15m','30m','1h','4h','1d'].map(x=><option key={x}>{x}</option>)}</select></div></div>
   {page==='AI Scanner'?<><section style={S.panel}><div style={{...S.row,justifyContent:'space-between'}}><div><h2 style={{fontSize:18,margin:'0 0 6px'}}>24/7 Market Intelligence Scanner</h2><div style={S.muted}>Binance + Bybit · Spot + Linear Futures · Paper signals only</div></div><button style={{...S.button,...S.active}} onClick={runScanNow}>Scan now</button></div>{scannerError?<p style={{color:'#f0b84b',padding:0,marginTop:14}}>{scannerError}</p>:null}</section><section style={S.grid}><div style={S.card}><div style={S.label}>SCANNER STATUS</div><div style={{...S.value,fontSize:19,color:scanner?.running?'#19c79a':'#f0b84b'}}>{scanner?.running?'RUNNING':'NOT CONNECTED'}</div><div style={S.muted}>Live execution disabled</div></div><div style={S.card}><div style={S.label}>DISCOVERED MARKETS</div><div style={S.value}>{fmt(scanner?.symbols)}</div><div style={S.muted}>Spot + linear market pairs</div></div><div style={S.card}><div style={S.label}>MARKETS SCANNED</div><div style={S.value}>{fmt(scanner?.scanned)}</div><div style={S.muted}>Across completed batches</div></div><div style={S.card}><div style={S.label}>PAPER SIGNALS</div><div style={S.value}>{fmt(signals.length)}</div><div style={S.muted}>Stored signal history returned</div></div></section><section style={S.panel}><div style={{...S.row,justifyContent:'space-between'}}><h2 style={{fontSize:17,margin:'0'}}>Scanner activity</h2><span style={S.muted}>Refreshes every 15 seconds</span></div><div style={{...S.grid,marginTop:14}}><div><div style={S.label}>LAST CYCLE</div><div style={{marginTop:6}}>{scanner?.lastCycleAt?new Date(scanner.lastCycleAt).toLocaleString():'—'}</div></div><div><div style={S.label}>BATCH SIZE</div><div style={{marginTop:6}}>{fmt(scanner?.batchSize)}</div></div><div><div style={S.label}>TIMEFRAME</div><div style={{marginTop:6}}>{scanner?.timeframe||'—'}</div></div><div><div style={S.label}>MIN CONFIDENCE</div><div style={{marginTop:6}}>{scanner?.minConfidence??'—'}%</div></div><div><div style={S.label}>FAILED MARKETS</div><div style={{marginTop:6}}>{fmt(scanner?.failures)}</div></div><div><div style={S.label}>LAST ERROR</div><div style={{marginTop:6,overflowWrap:'anywhere'}}>{scanner?.lastError||'None reported'}</div></div></div></section><section style={S.panel}><h2 style={{fontSize:17,marginTop:0}}>Best picks · latest paper signals</h2><div style={{overflowX:'auto'}}><table style={S.table}><thead><tr>{['Pair','Market','Direction','Entry','Confidence','Created'].map(x=><th key={x} style={S.cell}>{x}</th>)}</tr></thead><tbody>{signals.slice(0,30).map(x=><tr key={x.id}><td style={S.cell}><b>{x.symbol}</b><div style={S.muted}>{x.exchange}</div></td><td style={S.cell}>{x.marketType}</td><td style={{...S.cell,color:x.direction==='LONG'?'#19c79a':'#f05b72'}}>{x.direction}</td><td style={S.cell}>{fmt(x.entry)}</td><td style={S.cell}>{fmt(x.confidence)}%</td><td style={S.cell}>{x.createdAt?new Date(x.createdAt).toLocaleTimeString():'—'}</td></tr>)}</tbody></table></div>{signals.length===0?<p style={S.muted}>No paper signals received yet. Scanner data appears when the backend is running and finds a confirmed setup.</p>:null}</section><section style={S.panel}><h2 style={{fontSize:16,marginTop:0}}>Safety</h2><div style={S.row}><span style={S.positive}>● Live execution: OFF</span><span style={S.positive}>● Paper mode: ON</span><span style={S.muted}>No exchange trading keys required for public scanning.</span></div></section></>:null}
   {page==='Screener'?<section style={S.panel}><h2 style={{fontSize:17,marginTop:0}}>Live market screener · {exchange.toUpperCase()}</h2><p style={S.muted}>Top watchlist symbols · refreshes every 20 seconds</p><div style={{overflowX:'auto'}}><table style={S.table}><thead><tr>{['Symbol','Last price','24H change','24H high','24H low'].map(x=><th key={x} style={S.cell}>{x}</th>)}</tr></thead><tbody>{scanRows.map(r=><tr key={r.symbol}><td style={S.cell}><b>{r.symbol}</b></td><td style={S.cell}>{fmt(r.last)}</td><td style={{...S.cell,...(Number(r.change)>=0?S.positive:S.negative)}}>{Number(r.change)>=0?'+':''}{fmt(r.change)}%</td><td style={S.cell}>{fmt(r.high)}</td><td style={S.cell}>{fmt(r.low)}</td></tr>)}</tbody></table></div>{scanRows.length===0?<p style={S.muted}>Loading screener data or exchange request failed.</p>:null}</section>:null}
   {page==='Indicators'?<section style={S.panel}><h2 style={{fontSize:17,marginTop:0}}>Technical indicators · {symbol} · {interval}</h2><div style={S.grid}><div style={S.card}><div style={S.label}>EMA 20</div><div style={S.value}>{ema20===null?'—':fmt(ema20)}</div><div style={S.muted}>{ema20===null?'Need more candles':last>=ema20?'Price above EMA20':'Price below EMA20'}</div></div><div style={S.card}><div style={S.label}>EMA 50</div><div style={S.value}>{ema50===null?'—':fmt(ema50)}</div><div style={S.muted}>{ema50===null?'Need more candles':last>=ema50?'Price above EMA50':'Price below EMA50'}</div></div><div style={S.card}><div style={S.label}>RSI 14</div><div style={S.value}>{rsi14===null?'—':fmt(rsi14)}</div><div style={S.muted}>{rsi14===null?'Need more candles':rsi14>=70?'Overbought zone':rsi14<=30?'Oversold zone':'Neutral zone'}</div></div></div><p style={S.muted}>Calculated from the latest loaded candle closes. Indicators are informational, not trade signals.</p></section>:null}
   {page==='Chart'?<section style={S.panel}><div style={{...S.row,justifyContent:'space-between'}}><h2 style={{fontSize:16,marginTop:0}}>{symbol} · {interval} Price Chart</h2><span style={S.muted}>{closes.length} points</span></div>{closes.length>1?<svg viewBox="0 0 600 190" role="img" aria-label={symbol+' price chart'} style={{width:'100%',height:'auto',display:'block',background:'#091321',borderRadius:8}}><line x1="0" y1="20" x2="600" y2="20" stroke="#26364d"/><line x1="0" y1="95" x2="600" y2="95" stroke="#26364d"/><line x1="0" y1="170" x2="600" y2="170" stroke="#26364d"/><polyline points={linePoints} fill="none" stroke="#19c79a" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"/></svg>:<p style={S.muted}>Chart data is not available yet.</p>}<div style={S.row}><span style={S.muted}>Low: {fmt(low)}</span><span style={S.muted}>High: {fmt(high)}</span><span style={S.muted}>Latest: {fmt(closes[closes.length-1])}</span></div></section>:null}
   {page==='Overview'?<section style={S.grid}>
    <div style={S.card}><div style={S.label}>SYMBOL</div><div style={S.value}>{symbol}</div><div style={S.muted}>{exchange.toUpperCase()}</div></div>
    <div style={S.card}><div style={S.label}>LAST PRICE · USDT</div><div style={S.value}>{last?fmt(last):'—'}</div><div style={{...(pct>=0?S.positive:S.negative),fontSize:13}}>{ticker?(pct>=0?'+':'')+fmt(pct)+'%':'Waiting for exchange data'}</div></div>
    <div style={S.card}><div style={S.label}>24H HIGH</div><div style={S.value}>{ticker?fmt(ticker.highPrice):'—'}</div></div>
    <div style={S.card}><div style={S.label}>24H LOW</div><div style={S.value}>{ticker?fmt(ticker.lowPrice):'—'}</div></div>
   </section>:null}
   {page==='Overview'||page==='Chart'?<section style={S.panel}><div style={{...S.row,justifyContent:'space-between'}}><h2 style={{margin:0,fontSize:16}}>Market status</h2><span style={S.muted}>{candles.length} bars loaded</span></div><p style={{color:'#b7c5d7',marginBottom:0}}>{message}</p></section>:null}
   {page==='Overview'||page==='Chart'?<section style={{...S.grid,gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))'}}>
    <div style={S.panel}><h2 style={{fontSize:16,marginTop:0}}>Order Book · Asks</h2><table style={S.table}><tbody>{asks.slice(0,8).map((r,i)=><tr key={'a'+i}><td style={S.cell}>{fmt(r[0])}</td><td style={S.cell}>{fmt(r[1])}</td></tr>)}</tbody></table>{asks.length===0?<p style={S.muted}>No order-book data available.</p>:null}</div>
    <div style={S.panel}><h2 style={{fontSize:16,marginTop:0}}>Order Book · Bids</h2><table style={S.table}><tbody>{bids.slice(0,8).map((r,i)=><tr key={'b'+i}><td style={S.cell}>{fmt(r[0])}</td><td style={S.cell}>{fmt(r[1])}</td></tr>)}</tbody></table>{bids.length===0?<p style={S.muted}>No order-book data available.</p>:null}</div>
   </section>:null}
   {page==='Overview'?<section style={S.panel}><h2 style={{fontSize:16,marginTop:0}}>Safety & execution</h2><div style={S.row}><span style={S.positive}>● Live execution: OFF</span><span style={S.positive}>● Paper mode: ON</span><span style={S.muted}>Public market data only; no trading credentials used.</span></div></section>:null}
   {page==='Overview'?<footer style={{...S.muted,padding:'20px 4px'}}>BOTGACH independent trading research terminal. Public data is provided by Binance/Bybit APIs. Not investment advice.</footer>:null}
  </main>
 </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
