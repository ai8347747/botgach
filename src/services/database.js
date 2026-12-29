import mysql from 'mysql2/promise';
import { readFileSync } from 'node:fs';
let pool;
const state={enabled:process.env.DB_ENABLED==='true',connected:false,lastError:null};
export const getDatabaseState=()=>({...state});
function tlsOptions(){
 if(process.env.DB_SSL!=='true')return undefined;
 const caPath=process.env.DB_SSL_CA;
 return {minVersion:'TLSv1.2',rejectUnauthorized:true,...(caPath?{ca:readFileSync(caPath,'utf8')}:{})};
}
export async function dbQuery(sql,params=[]){
 if(!state.enabled)return null;
 try{
  pool ||= mysql.createPool({
   host:process.env.DB_HOST||'127.0.0.1',
   port:Number(process.env.DB_PORT||3306),
   user:process.env.DB_USER||'botgach',
   password:process.env.DB_PASSWORD||'',
   database:process.env.DB_NAME||'botgach',
   waitForConnections:true,
   connectionLimit:Number(process.env.DB_POOL_SIZE||5),
   decimalNumbers:true,
   enableKeepAlive:true,
   ...(process.env.DB_SSL==='true'?{ssl:tlsOptions()}:{})
  });
  const [rows]=await pool.execute(sql,params);
  state.connected=true;state.lastError=null;return rows;
 }catch(e){state.connected=false;state.lastError=e.message;throw e;}
}
export async function initializeDatabase(){if(state.enabled)await dbQuery('SELECT 1');}
