'use strict';
/* ============================================================
   SysWatch – Renderer (full)
   ============================================================ */
const MAX_LIVE=40, THRESHOLD=85, ALERT_HIDE=8000, ANIM=280;
const $=id=>document.getElementById(id);
const ses={cpu:{peak:0,sum:0,n:0},ram:{peak:0,sum:0,n:0}};

/* ══ THEME TOGGLE ═══════════════════════════════════════════ */
let isDark=localStorage.getItem('syswatch-theme')!=='light';
const themeBtn=$('theme-btn');
function applyTheme(){
  document.documentElement.classList.toggle('light',!isDark);
  themeBtn.textContent=isDark?'🌙':'☀️';
  localStorage.setItem('syswatch-theme',isDark?'dark':'light');
}
themeBtn.addEventListener('click',()=>{isDark=!isDark;applyTheme();});
applyTheme();

/* ══ SOUND ══════════════════════════════════════════════════ */
let muted=false, snd=null;
function initSound(){
  snd=new Audio('./assets/Alarm Sound Effect.mp3');
  snd.volume=0.65;
  snd.addEventListener('error',()=>{
    snd=new Audio('./assets/alert.mp3');
    snd.volume=0.65;
    snd.addEventListener('error',()=>{snd=null;});
  });
}
function playSound(){if(!muted&&snd){snd.currentTime=0;snd.play().catch(()=>{});}}
$('mute-btn').addEventListener('click',()=>{
  muted=!muted;
  $('mute-btn').textContent=muted?'🔇':'🔊';
  $('mute-btn').classList.toggle('muted',muted);
});

/* ══ CLOCK ══════════════════════════════════════════════════ */
const clockEl=$('clock');
function tick(){clockEl.textContent=new Date().toLocaleTimeString('en-GB');}
tick();setInterval(tick,1000);

/* ══ ALERT BANNER ═══════════════════════════════════════════ */
let hideTimer=null;
function showBanner({type,value,threshold}){
  clearTimeout(hideTimer);
  $('alert-msg').innerHTML=`<strong>${type.toUpperCase()} at ${value}%</strong> — exceeded the ${threshold}% threshold!`;
  $('alert-banner').className='alert-banner visible'+(type==='cpu'?' cpu-t':'');
  const icon=$('alert-banner').querySelector('.alert-icon');
  icon.style.animation='none';requestAnimationFrame(()=>{icon.style.animation='';});
  playSound();
  hideTimer=setTimeout(()=>$('alert-banner').classList.remove('visible'),ALERT_HIDE);
}
$('alert-close').addEventListener('click',()=>{clearTimeout(hideTimer);$('alert-banner').classList.remove('visible');});

/* ══ SIDEBAR NAV ════════════════════════════════════════════ */
document.querySelectorAll('.nav-item').forEach(btn=>{
  btn.addEventListener('click',()=>{
    document.querySelectorAll('.nav-item').forEach(b=>b.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
    btn.classList.add('active');
    $(`view-${btn.dataset.view}`).classList.add('active');
  });
});

/* ══ BATTERY ════════════════════════════════════════════════ */
function updateBattery(b){
  if(!b.hasBattery){$('battery-widget').style.display='none';return;}
  $('battery-widget').style.display='flex';
  const pct=Math.round(b.percent);
  $('bat-icon').textContent=b.isCharging?'🔌':'🔋';
  $('bat-pct').textContent=pct+'%';
  const bar=$('bat-bar');
  bar.style.width=pct+'%';
  bar.className='bat-bar'+(b.isCharging?' charging':pct<=20?' low':pct<=40?' mid':'');
  if(b.timeRemaining>0&&!b.isCharging){
    const h=Math.floor(b.timeRemaining/60),m=b.timeRemaining%60;
    $('bat-time').textContent=h>0?`${h}h ${m}m left`:`${m}m left`;
  } else if(b.isCharging){
    $('bat-time').textContent='Charging…';
  } else {
    $('bat-time').textContent='';
  }
}

/* ══ CHART FACTORY ══════════════════════════════════════════ */
function buildMini(id,color,rgb){
  const ctx=$(id).getContext('2d');
  const g=ctx.createLinearGradient(0,0,0,140);
  g.addColorStop(0,`rgba(${rgb},.3)`);g.addColorStop(1,`rgba(${rgb},0)`);
  return new Chart(ctx,{
    type:'line',
    data:{labels:[],datasets:[{data:[],borderColor:color,borderWidth:2,
      backgroundColor:g,fill:true,tension:.4,pointRadius:0,pointHoverRadius:4}]},
    options:{
      responsive:true,maintainAspectRatio:false,animation:{duration:ANIM},
      plugins:{legend:{display:false},tooltip:{mode:'index',intersect:false,
        callbacks:{label:c=>` ${c.parsed.y.toFixed(1)}%`}}},
      scales:{x:{display:false},
        y:{min:0,max:100,grid:{color:'rgba(48,54,61,.4)',drawBorder:false},border:{display:false},
          ticks:{color:'#888',font:{family:'JetBrains Mono',size:10},stepSize:25,callback:v=>v+'%'}}},
    },
  });
}

function buildMulti(id,datasets,yMax,yFmt){
  return new Chart($(id).getContext('2d'),{
    type:'line',
    data:{labels:[],datasets},
    options:{
      responsive:true,maintainAspectRatio:false,animation:{duration:ANIM},
      plugins:{
        legend:{display:true,labels:{color:'#8b949e',font:{family:'Inter',size:11},boxWidth:12,padding:12}},
        tooltip:{mode:'index',intersect:false,callbacks:{label:c=>` ${c.dataset.label}: ${(yFmt||String)(c.parsed.y)}`}},
      },
      scales:{
        x:{grid:{color:'rgba(48,54,61,.3)',drawBorder:false},border:{display:false},
          ticks:{color:'#888',font:{family:'JetBrains Mono',size:9},maxRotation:0,maxTicksLimit:10}},
        y:{min:0,max:yMax||undefined,grid:{color:'rgba(48,54,61,.3)',drawBorder:false},border:{display:false},
          ticks:{color:'#888',font:{family:'JetBrains Mono',size:10},callback:yFmt||String}},
      },
    },
  });
}

function buildHistoryChart(records){
  return new Chart($('history-chart').getContext('2d'),{
    type:'line',
    data:{
      labels:records.map(r=>r.label||r.timestamp||''),
      datasets:[
        {label:'CPU',data:records.map(r=>r.cpu),borderColor:'#58a6ff',borderWidth:2,
         backgroundColor:'rgba(88,166,255,.08)',fill:true,tension:.4,pointRadius:2},
        {label:'RAM',data:records.map(r=>r.ram),borderColor:'#3fb950',borderWidth:2,
         backgroundColor:'rgba(63,185,80,.08)',fill:true,tension:.4,pointRadius:2},
      ],
    },
    options:{
      responsive:true,maintainAspectRatio:false,animation:{duration:500},
      plugins:{
        legend:{display:true,labels:{color:'#8b949e',font:{family:'Inter',size:11},boxWidth:12,padding:12}},
        tooltip:{mode:'index',intersect:false,callbacks:{label:c=>` ${c.dataset.label}: ${c.parsed.y.toFixed(1)}%`}},
      },
      scales:{
        x:{grid:{color:'rgba(48,54,61,.3)',drawBorder:false},border:{display:false},
          ticks:{color:'#888',font:{family:'JetBrains Mono',size:9},maxRotation:0,maxTicksLimit:12}},
        y:{min:0,max:100,grid:{color:'rgba(48,54,61,.3)',drawBorder:false},border:{display:false},
          ticks:{color:'#888',font:{family:'JetBrains Mono',size:10},stepSize:25,callback:v=>v+'%'}},
      },
    },
  });
}

function push(chart,...vals){
  const now=new Date().toLocaleTimeString('en-GB');
  chart.data.labels.push(now);
  vals.forEach((v,i)=>chart.data.datasets[i].data.push(v));
  while(chart.data.labels.length>MAX_LIVE){
    chart.data.labels.shift();
    chart.data.datasets.forEach(d=>d.data.shift());
  }
  chart.update('none');
}

/* ══ HISTORY TABS + DATE PICKER ════════════════════════════ */
let histChart=null, activeRange='day', tabLock=false;

async function loadRange(range,customParams){
  if(tabLock)return;tabLock=true;
  const loadEl=$('history-loading');
  loadEl.style.display='block';loadEl.textContent='Loading…';
  try{
    let records=[];
    if(range==='custom'&&customParams){
      records=await window.electronAPI.getHistoryCustom(customParams);
    } else {
      records=await window.electronAPI.getHistoryByRange(range);
    }
    if(!histChart)return;
    histChart.data.labels=records.map(r=>r.label||'');
    histChart.data.datasets[0].data=records.map(r=>r.cpu);
    histChart.data.datasets[1].data=records.map(r=>r.ram);
    histChart.update();
    if(!records.length){loadEl.textContent='No data for this range yet.';loadEl.style.display='block';}
    else loadEl.style.display='none';
  }catch{loadEl.textContent='Failed to load.';}
  finally{tabLock=false;}
}

function initTabs(){
  const tabs=document.querySelectorAll('.tab-btn');
  const dateRow=$('date-range-row');
  tabs.forEach(btn=>{
    btn.addEventListener('click',async()=>{
      const range=btn.dataset.range;
      tabs.forEach(b=>{b.classList.remove('active');b.setAttribute('aria-selected','false');});
      btn.classList.add('active');
      activeRange=range;
      dateRow.classList.toggle('visible',range==='custom');
      if(range!=='custom') await loadRange(range);
    });
  });
  // Default dates for custom picker
  const today=new Date();
  const yesterday=new Date(today);yesterday.setDate(today.getDate()-1);
  $('date-from').value=yesterday.toISOString().slice(0,10);
  $('date-to').value=today.toISOString().slice(0,10);

  $('date-apply').addEventListener('click',async()=>{
    const from=$('date-from').value;
    const to=$('date-to').value;
    if(!from||!to){$('date-hint').textContent='Pick both dates.';return;}
    if(from>to){$('date-hint').textContent='Start must be before end.';return;}
    $('date-hint').textContent='';
    await loadRange('custom',{from:from+' 00:00:00',to:to+' 23:59:59'});
  });
}

/* ══ STATUS HELPERS ════════════════════════════════════════ */
function statusOf(pct){
  if(pct>=90)return{label:'Critical',cls:'crit'};
  if(pct>=70)return{label:'High',cls:'warn'};
  return{label:'Normal',cls:''};
}
function applyStatus(el,pct){
  const{label,cls}=statusOf(pct);
  el.textContent=label;
  el.className=el.className.replace(/\s*(warn|crit)/g,'')+(cls?' '+cls:'');
}
function setBar(el,pct,danger){
  el.style.width=pct+'%';
  el.classList.toggle('danger',!!(danger&&pct>=THRESHOLD));
}

/* ══ PROCESSES ══════════════════════════════════════════════ */
function renderProcs({byCpu,byRam}){
  const tbody=id=>{const t=$(id);return t?t.querySelector('tbody'):null;};
  const cpuT=tbody('cpu-proc-table');
  const ramT=tbody('ram-proc-table');
  if(cpuT) cpuT.innerHTML=byCpu.length
    ?byCpu.map(p=>`<tr>
        <td class="proc-name" title="${p.name}">${p.name}</td>
        <td class="proc-pid">${p.pid}</td>
        <td class="proc-cpu">${p.cpu}%</td>
        <td class="proc-ram">${p.mem} MB</td></tr>`).join('')
    :'<tr><td colspan="4" class="proc-empty">Waiting…</td></tr>';
  if(ramT) ramT.innerHTML=byRam.length
    ?byRam.map(p=>`<tr>
        <td class="proc-name" title="${p.name}">${p.name}</td>
        <td class="proc-pid">${p.pid}</td>
        <td class="proc-ram">${p.mem} MB</td>
        <td class="proc-cpu">${p.cpu}%</td></tr>`).join('')
    :'<tr><td colspan="4" class="proc-empty">Waiting…</td></tr>';
}

/* ══ SMART INSIGHTS ════════════════════════════════════════ */
const events=[],rCpu=[],rRam=[];
const cd2={cpuH:0,ramH:0,spike:0,trend:0,stable:0};
let stableN=0;

function addEvent(text,type='info'){
  const time=new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
  events.unshift({text,type,time});
  if(events.length>30)events.pop();
  const el=$('event-log');
  el.innerHTML=events.map(e=>
    `<div class="event-item ${e.type}">
      <span class="event-time">${e.time}</span>
      <span class="event-text">${e.text}</span>
    </div>`).join('');
}

function analyze({cpu,ram}){
  const now=Date.now();
  rCpu.push(cpu);rRam.push(ram);
  if(rCpu.length>6){rCpu.shift();rRam.shift();}
  if(cpu>=THRESHOLD&&now-cd2.cpuH>30000){cd2.cpuH=now;addEvent(`🔴 High CPU — ${cpu}%`,'critical');}
  if(ram>=THRESHOLD&&now-cd2.ramH>30000){cd2.ramH=now;addEvent(`🔴 High RAM — ${ram}%`,'critical');}
  if(rCpu.length>=2){
    const diff=rCpu.at(-1)-rCpu.at(-2);
    if(diff>20&&now-cd2.spike>10000){cd2.spike=now;addEvent(`⚡ CPU spike +${diff.toFixed(0)}%`,'warning');}
  }
  if(rRam.length>=4){
    const up=rRam.every((v,i,a)=>i===0||v>=a[i-1]);
    if(up&&now-cd2.trend>20000){cd2.trend=now;addEvent('📈 RAM increasing trend detected','warning');}
  }
  if(cpu<30&&ram<50){
    stableN++;
    if(stableN===12&&now-cd2.stable>60000){cd2.stable=now;stableN=0;addEvent('✅ System running stable','success');}
  }else stableN=0;
}

async function loadStats(){
  try{
    const s=await window.electronAPI.getStats();
    if(!s||!s.records)return;
    $('si-cpu-avg').textContent=(s.cpu_avg??'--')+' %';
    $('si-cpu-min').textContent=s.cpu_min??'--';
    $('si-cpu-max').textContent=s.cpu_max??'--';
    $('si-ram-avg').textContent=(s.ram_avg??'--')+' %';
    $('si-ram-min').textContent=s.ram_min??'--';
    $('si-ram-max').textContent=s.ram_max??'--';
    $('si-records').textContent=s.records??'--';
  }catch{}
}

/* ══ SPEED FORMAT ═══════════════════════════════════════════ */
function fmtSpeed(bps){
  if(bps>=1048576)return(bps/1048576).toFixed(1)+' MB/s';
  if(bps>=1024)return(bps/1024).toFixed(0)+' KB/s';
  return Math.round(bps)+' B/s';
}

/* ══ LIVE STATS HANDLER ════════════════════════════════════ */
function handleStats(s,cpuC,ramC,netC,diskC,gpuC){
  const{cpu,ram,ramUsed,ramTotal,network,disk,gpu}=s;
  const now=new Date().toLocaleTimeString('en-GB');

  // Dashboard
  $('cpu-value').textContent=cpu.toFixed(1);
  $('ram-value').textContent=ram.toFixed(1);
  $('ram-detail').textContent=`${ramUsed} / ${ramTotal} GB`;
  setBar($('cpu-bar'),cpu,true);setBar($('ram-bar'),ram,true);
  applyStatus($('cpu-status'),cpu);applyStatus($('ram-status'),ram);
  $('cpu-card').classList.toggle('alerting',cpu>=THRESHOLD);
  $('ram-card').classList.toggle('alerting',ram>=THRESHOLD);
  ses.cpu.peak=Math.max(ses.cpu.peak,cpu);ses.cpu.sum+=cpu;ses.cpu.n++;
  ses.ram.peak=Math.max(ses.ram.peak,ram);ses.ram.sum+=ram;ses.ram.n++;
  $('cpu-peak').textContent=ses.cpu.peak.toFixed(1)+' %';
  $('cpu-avg').textContent=(ses.cpu.sum/ses.cpu.n).toFixed(1)+' %';
  $('ram-peak').textContent=ses.ram.peak.toFixed(1)+' %';
  $('ram-avg').textContent=(ses.ram.sum/ses.ram.n).toFixed(1)+' %';
  push(cpuC,cpu);push(ramC,ram);

  // History live-append (day tab only)
  if(activeRange==='day'&&histChart){
    histChart.data.labels.push(now);
    histChart.data.datasets[0].data.push(cpu);
    histChart.data.datasets[1].data.push(ram);
    if(histChart.data.labels.length>120){histChart.data.labels.shift();histChart.data.datasets.forEach(d=>d.data.shift());}
    histChart.update('none');
    $('history-loading').style.display='none';
  }

  // Network
  $('net-rx').textContent=fmtSpeed(network.rx);
  $('net-tx').textContent=fmtSpeed(network.tx);
  $('net-iface').textContent='Interface: '+network.iface;
  push(netC,network.rx/1024,network.tx/1024);

  // Disk
  $('disk-pct').textContent=disk.use.toFixed(1)+' %';
  $('disk-detail').textContent=`${disk.used} / ${disk.size} GB`;
  $('disk-mount').textContent=disk.mount;
  $('disk-r').textContent=fmtSpeed(disk.rIO);
  $('disk-w').textContent=fmtSpeed(disk.wIO);
  setBar($('disk-bar'),disk.use);
  push(diskC,disk.rIO/1024,disk.wIO/1024);

  // GPU
  if(gpu){
    $('gpu-name').textContent=gpu.name;
    if(gpu.usage!=null){
      $('gpu-usage').textContent=gpu.usage.toFixed(1)+' %';
      setBar($('gpu-usage-bar'),gpu.usage);
      push(gpuC,gpu.usage);
      $('gpu-unavail').style.display='none';
    }else{$('gpu-usage').textContent='N/A';$('gpu-unavail').style.display='block';}
    if(gpu.vramPct!=null){
      $('gpu-vram').textContent=gpu.vramPct.toFixed(1)+' %';
      $('gpu-vram-detail').textContent=`${gpu.vramUsed} / ${gpu.vramTotal} MB`;
      setBar($('gpu-vram-bar'),gpu.vramPct);
    }else $('gpu-vram').textContent='N/A';
    $('gpu-temp').textContent=gpu.temp!=null?gpu.temp.toFixed(0)+' °C':'N/A';
  }else{
    $('gpu-name').textContent='No GPU detected';
    $('gpu-usage').textContent=$('gpu-vram').textContent=$('gpu-temp').textContent='N/A';
    $('gpu-unavail').style.display='block';
  }

  // Insights
  analyze({cpu,ram});
  if(ses.cpu.n%10===0)loadStats();
}

/* ══ INIT ═══════════════════════════════════════════════════ */
async function init(){
  initSound();

  let initH=[];
  try{initH=await window.electronAPI.getHistoryByRange('day');}catch{}

  const cpuC=buildMini('cpu-chart','#58a6ff','88,166,255');
  const ramC=buildMini('ram-chart','#3fb950','63,185,80');
  histChart=buildHistoryChart(initH);
  if(!initH.length){$('history-loading').textContent='No data yet — collecting…';}
  else $('history-loading').style.display='none';

  const netC=buildMulti('net-chart',[
    {label:'↓ Download (KB/s)',data:[],borderColor:'#a78bfa',borderWidth:2,backgroundColor:'rgba(167,139,250,.08)',fill:true,tension:.4,pointRadius:0},
    {label:'↑ Upload (KB/s)',  data:[],borderColor:'#7c3aed',borderWidth:2,backgroundColor:'rgba(124,58,237,.06)',fill:true,tension:.4,pointRadius:0},
  ],null,v=>v>=1024?(v/1024).toFixed(1)+'M':v.toFixed(0)+'K');

  const diskC=buildMulti('disk-chart',[
    {label:'Read (KB/s)', data:[],borderColor:'#fb923c',borderWidth:2,backgroundColor:'rgba(251,146,60,.08)',fill:true,tension:.4,pointRadius:0},
    {label:'Write (KB/s)',data:[],borderColor:'#f97316',borderWidth:2,backgroundColor:'rgba(249,115,22,.06)',fill:true,tension:.4,pointRadius:0},
  ],null,v=>v.toFixed(0)+'K');

  const gpuC=buildMulti('gpu-chart',[
    {label:'GPU %',data:[],borderColor:'#f472b6',borderWidth:2,backgroundColor:'rgba(244,114,182,.1)',fill:true,tension:.4,pointRadius:0},
  ],100,v=>v+'%');

  // Seed mini charts
  try{
    const raw=await window.electronAPI.getHistory();
    for(const r of raw){push(cpuC,r.cpu);push(ramC,r.ram);}
  }catch{}

  await loadStats();
  initTabs();

  window.electronAPI.onStats(s=>{try{handleStats(s,cpuC,ramC,netC,diskC,gpuC);}catch(e){console.error(e);}});
  window.electronAPI.onProcesses(p=>{try{renderProcs(p);}catch(e){console.error(e);}});
  window.electronAPI.onAlert(d=>{try{showBanner(d);}catch(e){console.error(e);}});
  window.electronAPI.onBattery(b=>{try{updateBattery(b);}catch(e){console.error(e);}});
}

init().catch(e=>console.error('[init]',e));
window.addEventListener('beforeunload',()=>window.electronAPI.removeAllListeners());