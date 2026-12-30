import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createChart, CandlestickSeries, LineSeries } from 'lightweight-charts';
import { ema, rsi, vwap } from './indicators';
const Glyph = ({ children }) => <span className="glyph">{children}</span>;
import './style.css';

// Set VITE_BOTGACH_API in the hosting build when the backend is deployed.
const API = (import.meta.env.VITE_BOTGACH_API || '').replace(/\/$/, '');
const headers = {};
const isThenable = value => value && (typeof value === 'object' || typeof value === 'function') && typeof value.then === 'function';
const safeText = (value, fallback = '—') => isThenable(value) || value == null || typeof value === 'object' ? fallback : String(value);
const fmt = n => isThenable(n) || n == null || typeof n === 'object' ? '—' : Number(n).toLocaleString(undefined, { maximumFractionDigits: 4 });
function App() {
  const [symbol, setSymbol] = useState('BTCUSDT');
  const [exchange, setExchange] = useState('binance');
  const [interval, setInterval] = useState('15m');
  const [candles, setCandles] = useState([]);
  const [ticker, setTicker] = useState(null);
  const [depth, setDepth] = useState(null);
  const [status, setStatus] = useState('CONNECTING');
  const [active, setActive] = useState('Chart');
  const [enabled, setEnabled] = useState({ ema20: true, ema50: true, vwap: false, rsi: true });
  const [error, setError] = useState('');
  const chartRef = useRef(null), candleRef = useRef(null), overlaysRef = useRef({});
  const rsiHost = useRef(null), rsiChartRef = useRef(null), rsiSeriesRef = useRef(null);
  const closes = useMemo(() => candles.map(c => c.close), [candles]);
  const price = ticker ? Number(ticker.lastPrice || ticker.price) : closes.at(-1);

  async function load() {
    try {
      setError('');
      const q = `?exchange=${exchange}`;
      const [k, t, d] = await Promise.all([
        fetch(`${API}/api/market/klines/${symbol}?interval=${interval}&limit=300${q}`),
        fetch(`${API}/api/market/ticker/${symbol}${q}`, { headers }),
        fetch(`${API}/api/market/depth/${symbol}?limit=15${q}`, { headers })
      ]);
      if (!k.ok || !t.ok || !d.ok) throw new Error('API response error. Check API URL, symbol and exchange availability.');
      const [kd, td, dd] = await Promise.all([k.json(), t.json(), d.json()]);
      setCandles(kd.data || []); setTicker(td.data); setDepth(dd.data); setStatus('LIVE');
    } catch (e) { setStatus('OFFLINE'); setError(e.message); }
  }

  useEffect(() => { load(); const id = setInterval(load, 15000); return () => clearInterval(id); }, [symbol, exchange, interval]);
  useEffect(() => {
    if (!chartRef.current || !candles.length) return;
    const chart = createChart(chartRef.current, {
      autoSize: true, layout: { background: { color: '#0b1220' }, textColor: '#93a4ba', fontFamily: 'Inter, sans-serif' },
      grid: { vertLines: { color: '#172235' }, horzLines: { color: '#172235' } },
      rightPriceScale: { borderColor: '#26364d' }, timeScale: { borderColor: '#26364d', timeVisible: true, secondsVisible: false },
      crosshair: { mode: 1 }
    });
    chartRef.current.style.position = 'relative';
    const candle = chart.addSeries(CandlestickSeries, { upColor: '#19c79a', downColor: '#f05b72', borderVisible: false, wickUpColor: '#19c79a', wickDownColor: '#f05b72' });
    candle.setData(candles.map(c => ({ time: Math.floor(c.time / 1000), open: c.open, high: c.high, low: c.low, close: c.close })));
    candleRef.current = candle;
    const closesNow = candles.map(c => c.close), times = candles.map(c => Math.floor(c.time / 1000));
    const addLine = (key, vals, color) => {
      const s = chart.addSeries(LineSeries, { color, lineWidth: 2, priceLineVisible: false, lastValueVisible: false });
      s.setData(vals.map((v, i) => v == null ? null : ({ time: times[i], value: v })).filter(Boolean));
      overlaysRef.current[key] = s;
    };
    addLine('ema20', ema(closesNow, 20), '#e8b84b');
    addLine('ema50', ema(closesNow, 50), '#9c8cff');
    addLine('vwap', vwap(candles), '#42b7e8');
    chart.timeScale().fitContent();
    chartRef.current._chart = chart;
    return () => { chart.remove(); chartRef.current && (chartRef.current._chart = null); overlaysRef.current = {}; };
  }, [candles]);

  useEffect(() => {
    Object.entries(overlaysRef.current).forEach(([key, series]) => series.applyOptions({ visible: Boolean(enabled[key]) }));
  }, [enabled, candles]);

  useEffect(() => {
    if (!rsiHost.current || !candles.length) return;
    const chart = createChart(rsiHost.current, { autoSize: true, height: 115, layout: { background: { color: '#0b1220' }, textColor: '#71839b' }, grid: { vertLines: { color: '#172235' }, horzLines: { color: '#172235' } }, rightPriceScale: { borderColor: '#26364d' }, timeScale: { visible: false } });
    const s = chart.addSeries(LineSeries, { color: '#b18cff', lineWidth: 2, priceLineVisible: false, lastValueVisible: true });
    const vals = rsi(closes, 14);
    s.setData(vals.map((v, i) => v == null ? null : ({ time: Math.floor(candles[i].time / 1000), value: v })).filter(Boolean));
    rsiChartRef.current = chart; rsiSeriesRef.current = s;
    return () => chart.remove();
  }, [candles]);

  const change = ticker?.priceChangePercent;
  const bids = depth?.bids || [], asks = depth?.asks || [];
  const nav = [{ name: 'Chart', icon: '▥' }, { name: 'Screener', icon: '⌕' }, { name: 'Indicators', icon: '∿' }, { name: 'Alerts', icon: '◉' }, { name: 'Replay', icon: '↻' }];
  return <div className="app">
    <header className="top"><div className="brand"><span className="logo">B</span><b>BOTGACH</b><small>TRADING TERMINAL</small></div><div className="connection"><i className={status === 'LIVE' ? 'dot live' : 'dot'} />{safeText(status, 'CONNECTING')}</div><button className="iconbtn" onClick={load}>↻</button><button className="iconbtn">⚙</button></header>
    <div className="tickerbar"><div className="pair"><strong>{symbol}</strong><span>SPOT</span></div><select value={exchange} onChange={e=>setExchange(e.target.value)}><option value="binance">BINANCE</option><option value="bybit">BYBIT</option></select><select value={interval} onChange={e=>setInterval(e.target.value)}>{['1m','5m','15m','30m','1h','4h','1d'].map(x=><option key={x}>{x}</option>)}</select><div className="lastprice">{safeText(price, '—') === '—' ? '—' : fmt(price)} <small>USDT</small></div><div className={Number(change)>=0?'positive':'negative'}>{safeText(change, '—') === '—' ? '—' : Number(change).toFixed(2)+'%'}</div><div className="ticker-meta">24H HIGH <b>{ticker ? fmt(ticker.highPrice) : '—'}</b></div><div className="ticker-meta">24H LOW <b>{ticker ? fmt(ticker.lowPrice) : '—'}</b></div></div>
    <div className="layout"><aside className="sidebar">{nav.map(n=><button key={n.name} className={active===n.name?'nav active':'nav'} onClick={()=>setActive(n.name)}><Glyph>{n.icon}</Glyph><span>{n.name}</span></button>)}<div className="sidebottom"><span aria-hidden="true">🛡</span> PAPER MODE</div></aside>
      <main className="main"><div className="toolbar"><div className="title"><h1>{active==='Chart'?'Market Chart':active}</h1><span>{symbol} · {interval} · {exchange.toUpperCase()}</span></div><div className="tools"><button onClick={()=>setEnabled(v=>({...v,ema20:!v.ema20}))} className={enabled.ema20?'tool selected':'tool'}>EMA 20</button><button onClick={()=>setEnabled(v=>({...v,ema50:!v.ema50}))} className={enabled.ema50?'tool selected':'tool'}>EMA 50</button><button onClick={()=>setEnabled(v=>({...v,vwap:!v.vwap}))} className={enabled.vwap?'tool selected':'tool'}>VWAP</button><button className="tool" onClick={()=>setActive('Indicators')}>☷ Studies</button></div></div>
      {error && <div className="error">{error}</div>}
      {active==='Indicators' ? <section className="panel indicator-grid"><h2>Indicator Library</h2>{['SMA','EMA','WMA','HMA','KAMA','Ichimoku','Supertrend','Parabolic SAR','RSI','MACD','Stochastic','CCI','MFI','ATR','Bollinger Bands','Keltner Channels','Donchian Channels','OBV','VWAP','Anchored VWAP','Volume Profile','Pivot Points','Fibonacci','Z-Score','Hurst Exponent'].map(x=><button className="study" key={x} onClick={()=>setEnabled(v=>({...v,[x.toLowerCase().replaceAll(' ','')]:!v[x.toLowerCase().replaceAll(' ','')]}))}>{x}<span>ADD</span></button>)}</section> :
      active==='Screener' ? <section className="panel"><h2>Market Screener</h2><p>Starter screener universe: BTCUSDT, ETHUSDT. Expand with configured exchange symbols in the API.</p><button className="tool selected" onClick={()=>{setSymbol('BTCUSDT');setActive('Chart')}}>Open BTCUSDT</button><button className="tool selected" onClick={()=>{setSymbol('ETHUSDT');setActive('Chart')}}>Open ETHUSDT</button></section> :
      active==='Alerts' ? <section className="panel"><h2>Price Alerts</h2><p>Alert rule editor is scheduled for the next terminal milestone. Live order execution remains disabled.</p></section> :
      active==='Replay' ? <section className="panel"><h2>Historical Replay</h2><p>Replay UI is scaffolded; deterministic bar-by-bar simulation is the next milestone.</p></section> :
      <><section className="chartpanel"><div className="charthead"><span>▥ PRICE ACTION</span><span>LIVE MARKET DATA · {safeText(candles.length)} BARS</span></div><div ref={chartRef} className="chart"/></section><section className="chartpanel rsi-panel"><div className="charthead"><span>∿ RSI (14)</span><span>OVERBOUGHT 70 · OVERSOLD 30</span></div><div ref={rsiHost} className="rsi-chart"/></section></>}
      <div className="bottomgrid"><section className="panel"><div className="panelhead"><h3>▤ ORDER BOOK</h3><span>DEPTH SNAPSHOT</span></div><div className="bookcols"><span>PRICE (USDT)</span><span>QTY</span></div><div className="book">{asks.slice(0,7).reverse().map((r,i)=><div className="bookrow ask" key={'a'+i}><span>{safeText(r[0]) === '—' ? '—' : fmt(r[0])}</span><span>{safeText(r[1]) === '—' ? '—' : fmt(r[1])}</span></div>)}{bids.slice(0,7).map((r,i)=><div className="bookrow bid" key={'b'+i}><span>{safeText(r[0]) === '—' ? '—' : fmt(r[0])}</span><span>{safeText(r[1]) === '—' ? '—' : fmt(r[1])}</span></div>)}</div></section><section className="panel"><div className="panelhead"><h3>▥ MARKET INTELLIGENCE</h3><span>PUBLIC DATA</span></div><div className="metric"><span>Exchange</span><b>{safeText(exchange).toUpperCase()}</b></div><div className="metric"><span>Symbol</span><b>{safeText(symbol)}</b></div><div className="metric"><span>Timeframe</span><b>{safeText(interval)}</b></div><div className="metric"><span>Data bars</span><b>{safeText(candles.length)}</b></div><div className="metric"><span>Execution</span><b className="positive">DISABLED</b></div></section></div>
      <footer>BOTGACH is an independent project. Charting by TradingView Lightweight Charts™ · Market data supplied by exchange APIs. Not investment advice.</footer>
      </main></div>
  </div>;
}
class TerminalErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('BOTGACH render failure', error, info); }
  render() {
    if (this.state.error) return <main style={{padding:24,color:'#ffd4dc',background:'#080d16',minHeight:'100vh',fontFamily:'system-ui'}}>
      <h2 style={{color:'#19c79a'}}>BOTGACH startup error</h2>
      <p>The terminal UI failed while rendering. Share this error with support:</p>
      <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',background:'#351c27',padding:12,borderRadius:8}}>{String(this.state.error?.stack || this.state.error)}</pre>
      <button onClick={() => location.reload()} style={{padding:10}}>Reload terminal</button>
    </main>;
    return this.props.children;
  }
}
const rootElement = document.getElementById('root');
if (rootElement) {
  try { createRoot(rootElement).render(<TerminalErrorBoundary><App/></TerminalErrorBoundary>); }
  catch (error) {
    rootElement.innerHTML = '<main style="padding:24px;color:#ffd4dc;background:#080d16;min-height:100vh;font-family:system-ui"><h2>BOTGACH startup error</h2><pre id="boot-error" style="white-space:pre-wrap;overflow-wrap:anywhere;background:#351c27;padding:12px;border-radius:8px"></pre></main>';
    document.getElementById('boot-error').textContent = String(error?.stack || error);
  }
} else { console.error('BOTGACH: #root element is missing'); }
