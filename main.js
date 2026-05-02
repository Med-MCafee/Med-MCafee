'use strict';
const{app,BrowserWindow,ipcMain,Notification}=require('electron');
const path=require('path');
const{getSystemStats,getTopProcesses,getBattery}=require('./services/system');
const{insertMetric,getLastMetrics,getStats,getMetricsByDay,getMetricsByWeek,getMetricsByYear,getMetricsByDateRange,closeDb}=require('./db/database');

let mainWindow=null,pollInterval=null,procInterval=null,batInterval=null;
const THRESHOLD=85,COOLDOWN=60000;
const cd={cpu:0,ram:0};

function maybeAlert(type,value){
  if(value<THRESHOLD)return;
  const now=Date.now();
  if(now-cd[type]<COOLDOWN)return;
  cd[type]=now;
  if(Notification.isSupported())new Notification({title:`⚠️ High ${type.toUpperCase()} Usage`,body:`${type.toUpperCase()} is at ${value}%`}).show();
  mainWindow?.webContents.send('resource-alert',{type,value,threshold:THRESHOLD});
}

function createWindow(){
  mainWindow=new BrowserWindow({
    width:1200,height:740,minWidth:900,minHeight:600,backgroundColor:'#0d1117',
    webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:false},
  });
  mainWindow.loadFile('index.html');
  mainWindow.setMenuBarVisibility(false);
  mainWindow.on('closed',()=>{mainWindow=null;});
}

function startPolling(){
  pollInterval=setInterval(async()=>{
    try{
      const s=await getSystemStats();
      insertMetric(s.cpu,s.ram);
      mainWindow?.webContents.send('stats-update',s);
      maybeAlert('cpu',s.cpu);maybeAlert('ram',s.ram);
    }catch(e){console.error('[poll]',e.message);}
  },2000);

  procInterval=setInterval(async()=>{
    try{
      const p=await getTopProcesses();
      mainWindow?.webContents.send('processes-update',p);
    }catch(e){console.error('[proc]',e.message);}
  },5000);

  // Battery every 15 s
  const pollBat=async()=>{
    try{
      const b=await getBattery();
      mainWindow?.webContents.send('battery-update',b);
    }catch{}
  };
  pollBat();
  batInterval=setInterval(pollBat,15000);
}

function stopPolling(){
  [pollInterval,procInterval,batInterval].forEach(t=>{if(t)clearInterval(t);});
  pollInterval=procInterval=batInterval=null;
}

ipcMain.handle('get-history',      ()=>    {try{return getLastMetrics(20);}catch{return[];}});
ipcMain.handle('get-stats',        ()=>    {try{return getStats(24);}catch{return{};}});
ipcMain.handle('get-history-range',(_,r)=> {
  try{
    if(r==='day')  return getMetricsByDay();
    if(r==='week') return getMetricsByWeek();
    if(r==='year') return getMetricsByYear();
    return[];
  }catch{return[];}
});
ipcMain.handle('get-history-custom',(_,{from,to})=>{
  try{return getMetricsByDateRange(from,to);}catch{return[];}
});
ipcMain.handle('get-app-path',()=>app.getAppPath());

app.whenReady().then(()=>{
  createWindow();startPolling();
  app.on('activate',()=>{if(!BrowserWindow.getAllWindows().length)createWindow();});
});
app.on('window-all-closed',()=>{stopPolling();closeDb();if(process.platform!=='darwin')app.quit();});
app.on('before-quit',()=>{stopPolling();closeDb();});