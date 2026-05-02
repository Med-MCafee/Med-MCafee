'use strict';
const{contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('electronAPI',{
  onStats:     cb=>ipcRenderer.on('stats-update',    (_,d)=>cb(d)),
  onProcesses: cb=>ipcRenderer.on('processes-update',(_,d)=>cb(d)),
  onAlert:     cb=>ipcRenderer.on('resource-alert',  (_,d)=>cb(d)),
  onBattery:   cb=>ipcRenderer.on('battery-update',  (_,d)=>cb(d)),
  getHistory:        ()  =>ipcRenderer.invoke('get-history'),
  getStats:          ()  =>ipcRenderer.invoke('get-stats'),
  getHistoryByRange: r   =>ipcRenderer.invoke('get-history-range',r),
  getHistoryCustom:  p   =>ipcRenderer.invoke('get-history-custom',p),
  getAppPath:        ()  =>ipcRenderer.invoke('get-app-path'),
  removeAllListeners:()=>{
    ['stats-update','processes-update','resource-alert','battery-update']
      .forEach(ch=>ipcRenderer.removeAllListeners(ch));
  },
});