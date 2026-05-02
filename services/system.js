'use strict';
const si = require('systeminformation');
const os = require('os');
function fmt1(n){return parseFloat((n||0).toFixed(1));}

async function getSystemStats(){
  const [cpuLoad,mem,nets,fsSizes,diskIO,gfx]=await Promise.all([
    si.currentLoad(),si.mem(),
    si.networkStats().catch(()=>[]),
    si.fsSize().catch(()=>[]),
    si.disksIO().catch(()=>null),
    si.graphics().catch(()=>null),
  ]);
  const cpu=fmt1(cpuLoad.currentLoad);
  const ram=fmt1((mem.active/mem.total)*100);
  const ramUsed=fmt1(mem.active/1073741824);
  const ramTotal=fmt1(mem.total/1073741824);
  const an=(nets||[]).filter(n=>n.iface&&!n.iface.toLowerCase().includes('lo'))
    .sort((a,b)=>(b.rx_sec+b.tx_sec)-(a.rx_sec+a.tx_sec))[0]||{};
  const network={rx:Math.max(0,an.rx_sec||0),tx:Math.max(0,an.tx_sec||0),iface:an.iface||'—'};
  const p=(fsSizes||[]).find(f=>f.mount==='C:'||f.mount==='/')||(fsSizes||[])[0]||{};
  const disk={
    use:fmt1(p.use||0),used:fmt1((p.used||0)/1073741824),
    size:fmt1((p.size||0)/1073741824),mount:p.mount||'—',
    rIO:Math.max(0,diskIO?.rIO_sec||0),wIO:Math.max(0,diskIO?.wIO_sec||0),
  };
  let gpu=null;
  if(gfx?.controllers?.[0]){
    const c=gfx.controllers[0];
    gpu={name:c.model||'GPU',usage:c.utilizationGpu!=null?fmt1(c.utilizationGpu):null,
      vramUsed:c.memoryUsed!=null?fmt1(c.memoryUsed):null,
      vramTotal:c.memoryTotal||c.vram||null,
      vramPct:(c.memoryTotal&&c.memoryUsed)?fmt1((c.memoryUsed/c.memoryTotal)*100):null,
      temp:c.temperatureGpu!=null?fmt1(c.temperatureGpu):null};
  }
  return{cpu,ram,ramUsed,ramTotal,network,disk,gpu};
}

async function getTopProcesses(){
  try{
    const result=await si.processes();
    const totalMB=os.totalmem()/1048576;
    const list=(result?.list||[]).filter(p=>p.name&&p.pid>0);
    const toE=p=>({name:p.name,pid:p.pid,cpu:fmt1(p.cpu||0),mem:Math.round(((p.mem||0)/100)*totalMB)});
    const byCpu=[...list].sort((a,b)=>(b.cpu||0)-(a.cpu||0)).slice(0,5).map(toE);
    const byRam=[...list].sort((a,b)=>(b.mem||0)-(a.mem||0)).slice(0,5).map(toE);
    return{byCpu,byRam};
  }catch(e){console.error('[processes]',e.message);return{byCpu:[],byRam:[]};}
}

async function getBattery(){
  try{
    const b=await si.battery();
    return{hasBattery:b.hasBattery||false,percent:b.percent||0,
      isCharging:b.isCharging||false,acConnected:b.acConnected||false,
      timeRemaining:b.timeRemaining||-1};
  }catch{return{hasBattery:false};}
}

module.exports={getSystemStats,getTopProcesses,getBattery};