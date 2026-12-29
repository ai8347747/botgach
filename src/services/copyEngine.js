import { randomUUID } from 'node:crypto';
import { getTicker } from './exchanges.js';
import { dbQuery,getDatabaseState } from './database.js';
const signals=[],paperQueue=[],snapshots=[],MAX_ITEMS=500;
let syncTimer=null,lastSyncAt=null,lastSyncError=null,persistenceError=null;
const rememberError=e=>{persistenceError=e.message;};
export async function initializeCopyEngine(){
 if(!getDatabaseState().enabled)return;
 const [ss,qs,ms]=await Promise.all([dbQuery('SELECT * FROM copied_signals ORDER BY received_at DESC LIMIT 500'),dbQuery('SELECT * FROM paper_copy_queue ORDER BY created_at DESC LIMIT 500'),dbQuery('SELECT * FROM market_snapshot_history ORDER BY captured_at DESC LIMIT 500')]);
 signals.splice(0,signals.length,...ss.map(r=>({id:r.id,source:r.source_name,symbol:r.symbol,direction:r.direction,timeframe:r.timeframe,entry:r.entry_price==null?null:Number(r.entry_price),stopLoss:r.stop_loss==null?null:Number(r.stop_loss),takeProfits:r.take_profits||[],receivedAt:new Date(r.received_at).toISOString(),status:r.status,execution:'DISABLED'})));
 paperQueue.splice(0,paperQueue.length,...qs.map(r=>({id:r.id,signalId:r.signal_id,symbol:r.symbol,direction:r.direction,status:r.status,liveExecution:false,createdAt:new Date(r.created_at).toISOString()})));
 snapshots.splice(0,snapshots.length,...ms.map(r=>({id:String(r.id),exchange:r.exchange_name,symbol:r.symbol,ticker:{lastPrice:Number(r.last_price),priceChangePercent:r.change_24h==null?null:Number(r.change_24h),volume:r.volume_24h==null?null:Number(r.volume_24h)},syncedAt:new Date(r.captured_at).toISOString()})));
}
export function listSources(){return [{id:'binance-public',type:'market-data',provider:'Binance',mode:'public-api',enabled:true},{id:'bybit-public',type:'market-data',provider:'Bybit',mode:'public-api',enabled:true},{id:'trusted-webhook',type:'signal-feed',provider:'User-configured webhook',mode:'authenticated-ingest',enabled:true}];}
export async function ingestSignal(input){
 const s={id:randomUUID(),source:String(input.source||'trusted-webhook').slice(0,80),symbol:String(input.symbol).toUpperCase(),direction:input.direction,timeframe:String(input.timeframe||'15m'),entry:input.entry??null,stopLoss:input.stopLoss??null,takeProfits:Array.isArray(input.takeProfits)?input.takeProfits.slice(0,5):[],receivedAt:new Date().toISOString(),status:'RECEIVED',execution:'DISABLED'};
 if(getDatabaseState().enabled)await dbQuery('INSERT INTO copied_signals(id,source_name,symbol,direction,timeframe,entry_price,stop_loss,take_profits,status,received_at) VALUES(?,?,?,?,?,?,?,?,?,?)',[s.id,s.source,s.symbol,s.direction,s.timeframe,s.entry,s.stopLoss,JSON.stringify(s.takeProfits),s.status,new Date(s.receivedAt)]);
 signals.unshift(s);if(signals.length>MAX_ITEMS)signals.length=MAX_ITEMS;return s;
}
export async function queuePaperCopy(id){
 const s=signals.find(x=>x.id===id);if(!s)return null;let q=paperQueue.find(x=>x.signalId===id);if(q)return q;
 q={id:randomUUID(),signalId:id,symbol:s.symbol,direction:s.direction,status:'PAPER_QUEUED',liveExecution:false,createdAt:new Date().toISOString()};
 if(getDatabaseState().enabled){await dbQuery('INSERT INTO paper_copy_queue(id,signal_id,symbol,direction,status,live_execution,created_at) VALUES(?,?,?,?,?,FALSE,?)',[q.id,q.signalId,q.symbol,q.direction,q.status,new Date(q.createdAt)]);await dbQuery("UPDATE copied_signals SET status='PAPER_QUEUED' WHERE id=?",[id]);}
 paperQueue.unshift(q);s.status=q.status;return q;
}
async function syncConfiguredMarkets(){
 const syms=String(process.env.COPY_SYMBOLS||'BTCUSDT,ETHUSDT').split(',').map(x=>x.trim().toUpperCase()).filter(x=>/^[A-Z0-9]{5,20}$/.test(x)).slice(0,20);
 const rs=await Promise.allSettled(syms.flatMap(symbol=>['binance','bybit'].map(async exchange=>({id:randomUUID(),exchange,symbol,ticker:await getTicker(exchange,symbol),syncedAt:new Date().toISOString()}))));
 for(const r of rs)if(r.status==='fulfilled'){const x=r.value;snapshots.unshift(x);if(getDatabaseState().enabled)try{await dbQuery('INSERT INTO market_snapshot_history(exchange_name,symbol,last_price,change_24h,volume_24h,captured_at) VALUES(?,?,?,?,?,?)',[x.exchange,x.symbol,Number(x.ticker.lastPrice||x.ticker.price),x.ticker.priceChangePercent??null,x.ticker.volume??null,new Date(x.syncedAt)]);}catch(e){rememberError(e);}}
 snapshots.length=Math.min(snapshots.length,MAX_ITEMS);lastSyncAt=new Date().toISOString();const failures=rs.filter(x=>x.status==='rejected');lastSyncError=failures.length?failures.length+' market source request(s) failed':null;
}
export function startAutoSync(){if(syncTimer)return;const ms=Math.max(15000,Number(process.env.COPY_SYNC_INTERVAL_MS||60000));syncConfiguredMarkets().catch(e=>lastSyncError=e.message);syncTimer=setInterval(()=>syncConfiguredMarkets().catch(e=>lastSyncError=e.message),ms);syncTimer.unref?.();}
export function getSyncState(){return{enabled:Boolean(syncTimer),intervalMs:Math.max(15000,Number(process.env.COPY_SYNC_INTERVAL_MS||60000)),symbols:String(process.env.COPY_SYMBOLS||'BTCUSDT,ETHUSDT').split(',').map(x=>x.trim().toUpperCase()),lastSyncAt,lastSyncError,database:getDatabaseState(),persistenceError};}
export const getSnapshots=()=>snapshots;export const getSignals=()=>signals;export const getPaperQueue=()=>paperQueue;
