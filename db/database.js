'use strict';
const path=require('path');
const Database=require('better-sqlite3');
const DB_PATH=path.join(__dirname,'..','monitor.db');
let db=null;
function getDb(){if(!db){db=new Database(DB_PATH);db.pragma('journal_mode = WAL');initSchema();}return db;}
function initSchema(){getDb().exec(`CREATE TABLE IF NOT EXISTS metrics(id INTEGER PRIMARY KEY AUTOINCREMENT,cpu REAL NOT NULL,ram REAL NOT NULL,timestamp TEXT NOT NULL DEFAULT (datetime('now')));`);}
function insertMetric(cpu,ram){getDb().prepare(`INSERT INTO metrics(cpu,ram,timestamp)VALUES(?,?,datetime('now'))`).run(cpu,ram);}
function getLastMetrics(limit=20){return getDb().prepare(`SELECT id,cpu,ram,timestamp FROM metrics ORDER BY id DESC LIMIT ?`).all(limit).reverse();}
function getStats(hours=24){return getDb().prepare(`SELECT ROUND(MIN(cpu),1) as cpu_min,ROUND(MAX(cpu),1) as cpu_max,ROUND(AVG(cpu),1) as cpu_avg,ROUND(MIN(ram),1) as ram_min,ROUND(MAX(ram),1) as ram_max,ROUND(AVG(ram),1) as ram_avg,COUNT(*) as records FROM metrics WHERE timestamp>=datetime('now','-'||?||' hours')`).get(hours)||{};}
function getMetricsByDay(){return getDb().prepare(`SELECT strftime('%H:00',timestamp) AS label,ROUND(AVG(cpu),1) AS cpu,ROUND(AVG(ram),1) AS ram FROM metrics WHERE timestamp>=datetime('now','-24 hours') GROUP BY strftime('%Y-%m-%d %H',timestamp) ORDER BY timestamp ASC`).all();}
function getMetricsByWeek(){return getDb().prepare(`SELECT strftime('%m/%d',timestamp) AS label,ROUND(AVG(cpu),1) AS cpu,ROUND(AVG(ram),1) AS ram FROM metrics WHERE timestamp>=datetime('now','-7 days') GROUP BY strftime('%Y-%m-%d',timestamp) ORDER BY timestamp ASC`).all();}
function getMetricsByYear(){return getDb().prepare(`SELECT strftime('%Y-%m',timestamp) AS label,ROUND(AVG(cpu),1) AS cpu,ROUND(AVG(ram),1) AS ram FROM metrics WHERE timestamp>=datetime('now','-1 year') GROUP BY strftime('%Y-%m',timestamp) ORDER BY timestamp ASC`).all();}
function getMetricsByDateRange(from,to){
  return getDb().prepare(`SELECT strftime('%m/%d %H:%M',timestamp) AS label,ROUND(AVG(cpu),1) AS cpu,ROUND(AVG(ram),1) AS ram FROM metrics WHERE timestamp BETWEEN ? AND ? GROUP BY strftime('%Y-%m-%d %H',timestamp) ORDER BY timestamp ASC`).all(from,to);
}
function closeDb(){if(db){db.close();db=null;}}
module.exports={insertMetric,getLastMetrics,getStats,getMetricsByDay,getMetricsByWeek,getMetricsByYear,getMetricsByDateRange,closeDb};