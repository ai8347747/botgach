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
   {page==='AI Scanner'?<div style={{display:'grid',gap:12}}>
    <section style={{...S.panel,marginTop:0,background:'linear-gradient(135deg,#0d1a29,#101323)'}}>
     <div style={{...S.row,justifyContent:'space-between'}}><div><div style={{...S.label,color:'#19c79a'}}>BOTGACH AUTONOMOUS MARKET INTELLIGENCE</div><h2 style={{fontSize:22,margin:'7px 0'}}>All-market AI Scanner</h2><div style={S.muted}>Binance · Bybit · Spot · USDT Perpetual · Paper mode</div></div><div style={{textAlign:'right'}}><div style={{color:scanner?.running?'#19c79a':'#f0b84b',fontWeight:800}}>● {scanner?.running?'SCANNING':'BACKEND OFFLINE'}</div><button style={{...S.button,...S.active,marginTop:9}} onClick={runScanNow}>↻ Scan now</button></div></div>
     {scannerError?<div style={{marginTop:12,padding:10,borderRadius:8,background:'#342619',color:'#f5c27a',fontSize:12}}>{scannerError}</div>:null}
    </section>
    <section className="scanner-panels" style={{display:'grid',gridTemplateColumns:'minmax(145px,1fr) minmax(260px,2.2fr) minmax(145px,1fr)',gap:10,alignItems:'stretch'}}>
     <div style={{...S.panel,margin:0}}>
      <div style={S.label}>SCANNER COVERAGE</div><div style={{fontSize:28,fontWeight:800,color:'#19c79a',marginTop:10}}>{fmt(scanner?.symbols)}</div><div style={S.muted}>Discovered markets</div>
      <div style={{height:1,background:'#243449',margin:'14px 0'}}/><div style={S.label}>SCANNED MARKETS</div><div style={{fontSize:22,fontWeight:750,marginTop:7}}>{fmt(scanner?.scanned)}</div><div style={S.muted}>Total scan attempts</div>
      <div style={{height:1,background:'#243449',margin:'14px 0'}}/><div style={S.label}>SCAN ERRORS</div><div style={{fontSize:20,fontWeight:750,color:'#f05b72',marginTop:7}}>{fmt(scanner?.failures)}</div>
     </div>
     <div style={{...S.panel,margin:0,position:'relative',overflow:'hidden',minHeight:245,background:'radial-gradient(ellipse at center,#173a3b 0%,#0c1828 48%,#0b1220 100%)'}}>
      <div style={{textAlign:'center',...S.label}}>LIVE SIGNAL NETWORK</div>
      <div style={{position:'relative',height:205,display:'grid',placeItems:'center'}}>
       <svg viewBox="0 0 520 205" preserveAspectRatio="none" style={{position:'absolute',inset:0,width:'100%',height:'100%'}}><g stroke="#1c9e83" strokeWidth="1.5" opacity=".55" fill="none"><path d="M260 102 L75 35 M260 102 L445 35 M260 102 L70 165 M260 102 L450 165 M260 102 L260 12 M260 102 L260 192 M260 102 L150 102 M260 102 L370 102"/></g><g fill="#20d5a7"><circle cx="75" cy="35" r="3"/><circle cx="445" cy="35" r="3"/><circle cx="70" cy="165" r="3"/><circle cx="450" cy="165" r="3"/><circle cx="260" cy="12" r="3"/><circle cx="260" cy="192" r="3"/></g></svg>
       <div style={{position:'relative',zIndex:1,width:92,height:92,borderRadius:'50%',border:'2px solid #25d6a9',background:'radial-gradient(circle,#1b665b,#0b1725 70%)',boxShadow:'0 0 35px #1b9d83',display:'grid',placeItems:'center',fontSize:34}}>◉</div>
       {[{t:'BTC',x:'5%',y:'8%'},{t:'ETH',x:'76%',y:'8%'},{t:'SOL',x:'3%',y:'72%'},{t:'BNB',x:'78%',y:'72%'},{t:'XRP',x:'42%',y:'0%'}].map(n=><div key={n.t} style={{position:'absolute',left:n.x,top:n.y,padding:'5px 8px',border:'1px solid #29465a',background:'#101e30',borderRadius:7,fontSize:10,color:'#a8c4d6'}}>{n.t}<div style={{color:'#19c79a',fontSize:8}}>MONITOR</div></div>)}
      </div>
      <div style={{textAlign:'center',fontSize:10,color:'#7e91a9'}}>Multi-market discovery · technical confluence · liquidity filter</div>
     </div>
     <div style={{...S.panel,margin:0}}>
      <div style={S.label}>SIGNAL SELECTION</div><div style={{fontSize:30,fontWeight:800,marginTop:9}}>{signals.length}</div><div style={S.muted}>Signals captured</div>
      <div style={{height:7,background:'#253348',borderRadius:8,marginTop:14,overflow:'hidden'}}><div style={{width:Math.min(100,signals.length/Math.max(1,scanner?.scanned||1)*100)+'%',height:'100%',background:'#19c79a'}}/></div>
      <div style={{display:'flex',justifyContent:'space-between',marginTop:8,fontSize:10,color:'#8fa1b8'}}><span>LONG {signals.filter(x=>x.direction==='LONG').length}</span><span>SHORT {signals.filter(x=>x.direction==='SHORT').length}</span></div>
      <div style={{height:1,background:'#243449',margin:'14px 0'}}/><div style={S.label}>BEST PICKS · RECENT</div>
      {signals.slice(0,5).map(x=><div key={x.id} style={{display:'flex',justifyContent:'space-between',gap:5,padding:'7px 0',borderBottom:'1px solid #1b2a40',fontSize:10}}><b>{x.symbol}</b><span style={{color:x.direction==='LONG'?'#19c79a':'#f05b72'}}>{x.direction} · {x.confidence}%</span></div>)}
      {signals.length===0?<div style={{...S.muted,marginTop:10}}>No confirmed picks yet</div>:null}
     </div>
    </section>
    <section style={{...S.panel,margin:0}}>
     <div style={{...S.row,justifyContent:'space-between'}}><div style={S.label}>EVERY SCAN · ACTIVITY PULSE</div><div style={S.muted}>{scanner?.cycles||0} cycles completed</div></div>
     <div style={{display:'grid',gridTemplateColumns:'repeat(48,minmax(3px,1fr))',gap:3,marginTop:12}}>{Array.from({length:48},(_,i)=><div key={i} title={'Scan activity '+(i+1)} style={{height:15,borderRadius:2,background:i<Math.min(48,scanner?.scanned||0)?(i%7===0?'#e35d78':'#1ac99b'):'#1b293b',opacity:i<Math.min(48,scanner?.scanned||0)?1:.7}}/>)}</div>
    </section>
    <section style={{...S.panel,margin:0}}>
     <div style={{...S.row,justifyContent:'space-between'}}><h2 style={{fontSize:16,margin:'0'}}>SIGNAL & SCAN TRANSACTIONS</h2><span style={S.muted}>{signals.length} signal events</span></div>
     <div style={{overflowX:'auto',marginTop:10}}><table style={S.table}><thead><tr>{['Time','Coin','Direction','Market','Entry','SL','Confidence','State'].map(x=><th key={x} style={S.cell}>{x}</th>)}</tr></thead><tbody>{signals.slice(0,60).map(x=><tr key={x.id}><td style={S.cell}>{x.createdAt?new Date(x.createdAt).toLocaleTimeString():'—'}</td><td style={S.cell}><b>{x.symbol}</b></td><td style={{...S.cell,color:x.direction==='LONG'?'#19c79a':'#f05b72'}}>{x.direction}</td><td style={S.cell}>{x.exchange} {x.marketType}</td><td style={S.cell}>{fmt(x.entry)}</td><td style={S.cell}>{fmt(x.stopLoss)}</td><td style={S.cell}>{fmt(x.confidence)}%</td><td style={{...S.cell,color:'#19c79a'}}>{x.status||'PAPER_SIGNAL'}</td></tr>)}</tbody></table></div>
     {signals.length===0?<div style={{padding:'18px 0',color:'#8799af',fontSize:12}}>Waiting for the scanner backend to discover markets and produce validated setups. No simulated signal data is displayed.</div>:null}
    </section>
    <section style={{...S.panel,margin:0}}><div style={{...S.row,justifyContent:'space-between'}}><div style={S.label}>SCANNER CONFIGURATION</div><span style={S.muted}>Auto refresh · 15 sec</span></div><div style={{...S.grid,marginTop:12}}><div><div style={S.label}>TIMEFRAME</div><b>{scanner?.timeframe||'15m'}</b></div><div><div style={S.label}>MIN CONFIDENCE</div><b>{scanner?.minConfidence??75}%</b></div><div><div style={S.label}>BATCH SIZE</div><b>{scanner?.batchSize??12}</b></div><div><div style={S.label}>LAST SCAN</div><b>{scanner?.lastCycleAt?new Date(scanner.lastCycleAt).toLocaleTimeString():'—'}</b></div><div><div style={S.label}>LIVE EXECUTION</div><b style={{color:'#19c79a'}}>OFF</b></div><div><div style={S.label}>PAPER MODE</div><b style={{color:'#19c79a'}}>ON</b></div></div></section>
   </div>:null}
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
