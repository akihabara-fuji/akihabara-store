'use strict';
// Evaluate just the pure reporting functions. Do not start the admin server.
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const server = read('server.js');
const admin = read('admin.html');
const get = (src, name, stop) => {
  const i = src.indexOf('function ' + name + '(');
  const j = src.indexOf(stop, i);
  if (i < 0 || j < 0) throw Error('Missing function ' + name);
  return src.slice(i, j) + '\nreturn ' + name;
};
const summary = new Function(get(server, 'summarizeOrderClicks', 'http.createServer'))();
const view = new Function('rp', get(admin, 'paidSummary', 'async function vstats'))(n => 'Rp ' + n);
let count = 0;
function check(ok, name) {
  if (!ok) throw Error(name);
  count++;
}
const days = ['2026-12-11', '2026-12-12'];
const rows = [
  {ts:'2026-12-10T16:59:59Z', status:'Dibayar', total:700},
  {ts:'2026-12-10T17:00:00Z', status:'Batal', total:99000},
  {ts:'2026-12-11T16:59:59Z', status:'Baru', total:49000},
  {ts:'2026-12-11T17:00:00Z', status:'Dibayar', total:148999},
  {ts:'2026-12-12T16:59:59Z', status:'Dibayar', total:29000},
  {ts:'2026-12-12T17:00:00Z', status:'Dibayar', total:55000},
  {ts:'missing', status:'Dibayar', total:75000}
];
const result = summary(rows, days);
check(result.clicks === 4, 'WIB boundaries');
check(result.days.map(day => day.o).join() === '2,2', 'per-day clicks');
check(result.paidOrders === 2, 'exclude canceled and pending');
check(result.paidValue === 177999, 'only sum paid values');
check(view(result).includes('50,0%') && view(result).includes('Rp 177999'), 'ratio and paid total');
check(!view({clicks:4}).includes('Rp 0'), 'legacy server is not zero payments');
check(view(summary([], days)).includes('—'), 'no clicks have no ratio');
check(summary(rows, days.slice(-1)).clicks === 2, 'one day filter');
rows[3].status = 'Batal';
check(summary(rows, days).paidValue === 29000, 'status correction');
rows[2].status = 'Dibayar';
check(summary(rows, days).paidValue === 78000, 'confirmed payment');
const many = Array.from({length: 250}, () => rows[2]);
check(summary(many, days).paidOrders === 250, 'summary independent of recent display limit');
check(server.includes('SELECT ts,status,total FROM orders') && server.includes('paidValue: orderStats.paidValue'), 'endpoint wired');
check(admin.includes('${paidSummary(o)}') && admin.includes('await vstats()'), 'panel refresh wired');
check(admin.includes('this.value,this)') && admin.includes('select.disabled = false'), 'status control wired');
console.log(count + ' checks passed');
