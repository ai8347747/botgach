import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API = String(import.meta.env.VITE_BOTGACH_API || '').replace(/\/$/, '');
const S = {
  app:{minHeight:'100vh',background:'#080d16',color:'#e5edf8',fontFamily:'Inter,system-ui,Arial,sans-serif'},
  top:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,padding:'14px 18px',borderBottom:'1px solid #1b2a40',position:'sticky',top:0,background:'#0b1220',zIndex:2},
  brand:{fontSize:20,fontWeight:800,letterSpacing:1,color:'#19c79a'},
  muted:{color:'#8fa1b8',fontSize:12},
  row:{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap'},
  nav:{display:'flex',gap:8,padding:'12px 16px',overflowX:'auto',borderBottom:'1px solid #1b2a40'},
  button:{background:'#111d2e',border:'1px solid #26364d',color:'#cbd8e8',borderRadius:8,padding:'10px 14px',fontWeight:600},
  active:{background:'#12372f',border:'1px solid #19c79a',color:'#48e0b5'},
  main:{padding:16,maxWidth:1400,margin:'0 auto'},
  grid:{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:12},
  card:{background:'#0d1726',border:'1px solid #1b2a40',borderRadius:12,padding:16,minWidth:0},
  label:{fontSize:11,color:'#8295ad',letterSpacing:1},
  value:{fontSize:24,fontWeight:750,marginTop:8,overflowWrap:'anywhere'},
  positive:{color:'#19c79a'},
  negative:{color:'#f05b72'},
  panel:{background:'#0d1726',border:'1px solid #1b2a40',borderRadius:12,padding:16,marginTop:14},
  table:{width:'100%',borderCollapse:'collapse',fontSize:13},
  cell:{padding:'10px 8px',borderBottom:'1px solid #1b2a40',textAlign:'left'}
};
function App(){
 const [symbol,setSymbol]=useState('BTCUSDT');
 const [exchange,setExchange]=useState('binance');
 const [interval,setIntervalValue]=useState('15m');
 const [page,setPage]=useState('Overview');
 const [status,setStatus]=useState('PAPER MODE');
 const [ticker,setTicker]=useState(null);
 const [depth,setDepth]=useState(null);
 const [candles,setCandles]=useState([]);
 const [message,setMessage]=useState(API?'Connecting to market API…':'Backend API is not configured. Dashboard is running in offline display mode.');
 useEffect(()=>{
  let alive=true;
  async function refresh(){
   if(!API){if(alive)setStatus('OFFLINE');return;}
   try{
    const q='?exchange='+encodeURIComponent(exchange);
    const responses=await Promise.all([
     fetch(API+'/api/market/ticker/'+encodeURIComponent(symbol)+q),
     fetch(API+'/api/market/depth/'+encodeURIComponent(symbol)+'?limit=12'+q),
     fetch(API+'/api/market/klines/'+encodeURIComponent(symbol)+'?interval='+encodeURIComponent(interval)+'&limit=100'+q)
    ]);
    if(responses.some(x=>!x.ok))throw new Error('Market API returned an unsuccessful response');
    const data=await Promise.all(responses.map(x=>x.json()));
    if(!alive)return;
    setTicker(data[0]&&data[0].data&&typeof data[0].data==='object'?data[0].data:null);
    setDepth(data[1]&&data[1].data&&typeof data[1].data==='object'?data[1].data:null);
    setCandles(Array.isArray(data[2]&&data[2].data)?data[2].data:[]);
    setStatus('LIVE');
    setMessage('Market data connected.');
   }catch(e){if(alive){setStatus('OFFLINE');setMessage(String(e&&e.message||'Market connection unavailable'));}}
  }
  refresh();
  const id=API?window.setInterval(refresh,15000):null;
  return ()=>{alive=false;if(id)window.clearInterval(id);};
 },[symbol,exchange,interval]);
 const last=ticker?Number(ticker.lastPrice||ticker.price||0):0;
 const pct=ticker?Number(ticker.priceChangePercent||0):0;
 const bids=depth&&Array.isArray(depth.bids)?depth.bids:[];
 const asks=depth&&Array.isArray(depth.asks)?depth.asks:[];
 const fmt=v=>{const n=Number(v);return Number.isFinite(n)?n.toLocaleString(undefined,{maximumFractionDigits:4}):'—';};
 const nav=['Overview','Chart','Screener','Indicators','Alerts','Replay'];
 return <div style={S.app}>
  <header style={S.top}><div><div style={S.brand}>BOTGACH</div><div style={S.muted}>TRADING TERMINAL · PAPER MODE</div></div><div style={S.row}><span style={{color:status==='LIVE'?'#19c79a':'#f0b84b',fontWeight:700}}>● {status}</span><button style={S.button} onClick={()=>window.location.reload()}>Refresh</button></div></header>
  <nav style={S.nav}>{nav.map(n=><button key={n} style={{...S.button,...(page===n?S.active:{})}} onClick={()=>setPage(n)}>{n}</button>)}</nav>
  <main style={S.main}>
   <div style={{...S.row,justifyContent:'space-between',marginBottom:14}}><div><h1 style={{fontSize:24,margin:'4px 0'}}>{page==='Overview'?'Market Overview':page}</h1><div style={S.muted}>Live exchange data · Automated execution disabled</div></div><div style={S.row}><select style={S.button} value={symbol} onChange={e=>setSymbol(e.target.value)}><option>BTCUSDT</option><option>ETHUSDT</option><option>BNBUSDT</option><option>SOLUSDT</option></select><select style={S.button} value={exchange} onChange={e=>setExchange(e.target.value)}><option value="binance">Binance</option><option value="bybit">Bybit</option></select><select style={S.button} value={interval} onChange={e=>setIntervalValue(e.target.value)}>{['1m','5m','15m','30m','1h','4h','1d'].map(x=><option key={x}>{x}</option>)}</select></div></div>
   <section style={S.grid}>
    <div style={S.card}><div style={S.label}>SYMBOL</div><div style={S.value}>{symbol}</div><div style={S.muted}>{exchange.toUpperCase()}</div></div>
    <div style={S.card}><div style={S.label}>LAST PRICE · USDT</div><div style={S.value}>{last?fmt(last):'—'}</div><div style={{...(pct>=0?S.positive:S.negative),fontSize:13}}>{ticker?(pct>=0?'+':'')+fmt(pct)+'%':'Awaiting API'}</div></div>
    <div style={S.card}><div style={S.label}>24H HIGH</div><div style={S.value}>{ticker?fmt(ticker.highPrice):'—'}</div></div>
    <div style={S.card}><div style={S.label}>24H LOW</div><div style={S.value}>{ticker?fmt(ticker.lowPrice):'—'}</div></div>
   </section>
   <section style={S.panel}><div style={{...S.row,justifyContent:'space-between'}}><h2 style={{margin:0,fontSize:16}}>Market status</h2><span style={S.muted}>{candles.length} bars loaded</span></div><p style={{color:'#b7c5d7',marginBottom:0}}>{message}</p></section>
   <section style={{...S.grid,gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))'}}>
    <div style={S.panel}><h2 style={{fontSize:16,marginTop:0}}>Order Book · Asks</h2><table style={S.table}><tbody>{asks.slice(0,8).map((r,i)=><tr key={'a'+i}><td style={S.cell}>{fmt(r[0])}</td><td style={S.cell}>{fmt(r[1])}</td></tr>)}</tbody></table>{asks.length===0?<p style={S.muted}>No order-book data available.</p>:null}</div>
    <div style={S.panel}><h2 style={{fontSize:16,marginTop:0}}>Order Book · Bids</h2><table style={S.table}><tbody>{bids.slice(0,8).map((r,i)=><tr key={'b'+i}><td style={S.cell}>{fmt(r[0])}</td><td style={S.cell}>{fmt(r[1])}</td></tr>)}</tbody></table>{bids.length===0?<p style={S.muted}>No order-book data available.</p>:null}</div>
   </section>
   <section style={S.panel}><h2 style={{fontSize:16,marginTop:0}}>Safety & execution</h2><div style={S.row}><span style={S.positive}>● Live execution: OFF</span><span style={S.positive}>● Paper mode: ON</span><span style={S.muted}>Signals are informational only.</span></div></section>
   <footer style={{...S.muted,padding:'20px 4px'}}>BOTGACH independent trading research terminal. Market data depends on backend API availability. Not investment advice.</footer>
  </main>
 </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
