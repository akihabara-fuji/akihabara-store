'use strict';
// No packages, network, real orders, credentials or production database required.
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const { cents, advice, mount } = require('./profit-overview.js');
const { prepare } = require('./prepare-staging.cjs');
const blog = require('../blog.js')({ db: { exec() {} } });
let passed = 0;
function check(ok, msg) {
  if (!ok) throw Error(msg);
  passed++;
}

const template = read('../template.html');
function render(products, query = '', category = 'all') {
  // Exercise the real product renderer without the animations or order API.
  const start = template.indexOf('function sellerToolBody(');
  const end = template.indexOf('const grads=', start);
  check(start >= 0 && end > start, 'template renderer found');
  const grid = {};
  const fn = new Function('photoProducts', 'photoGrid', 'pills', 'document', 'cart', 'qs', 'cat', 'fmt',
    template.slice(start, end) + '\nrender();');
  fn(products, grid, {}, {getElementById: () => null}, [], query, category, x => 'Rp ' + x);
  return grid.innerHTML;
}
const seller = { id: 'nmxhfp8my', title: 'Seller Profit Intelligence', free: true, category: 'Seller Spreadsheet', model: 'Web dashboard' };
const prompt = { ...seller, id: 'prompt', title: 'Free prompt', category: 'Claude' };
const paid = { ...seller, id: 'mentoring', title: 'Private 1-on-1', free: false, price: 148999 };
const cards = render([seller, prompt, paid]).split('</article>');
check(cards[0].includes('href="/seller-tools/"'), 'direct calculator link');
check(cards[0].includes('href="/seller-profit-intelligence/"'), 'dashboard link');
check(!/copyFree|addItem|Salin prompt/.test(cards[0]), 'no prompt or paid action on calculator');
check(cards[1].includes("copyFree('prompt')"), 'ordinary free prompt');
check(cards[2].includes("addItem('mentoring'") && cards[2].includes('148999'), 'paid item intact');
check(!render([{ ...seller, free: false, price: 1 }]).includes('/seller-tools/'), 'paid state wins');
check(!render([seller, prompt], '', 'Claude').includes('/seller-tools/'), 'category filter');
check(render([seller, prompt], 'profit').includes('/seller-tools/'), 'search');
check(render([{ ...seller, img: 'cover.jpg', gal: ['cover.jpg','other.jpg'] }]).includes('gal('), 'gallery');
check(!render([]).includes('/seller-tools/'), 'no invisible offer');

const doc = blog.clean(blog.parseMd(read('../drafts/tiktok-shop-break-even-ad-spend.md')));
const audit = article => blog.audit(article, []);
const result = audit(doc);
check(result.ok, JSON.stringify(result.checks.filter(c => !c.ok)));
check(doc.cta_u === '/seller-tools/' && blog.md2html(doc.body).includes('href="/seller-tools/"'), 'published link markup');
check(!audit({...doc, body: doc.body.replace('/seller-tools/', '/bogus/')}).ok, 'unknown internal URL rejected');
check(!audit({...doc, body: doc.body.replace('/seller-tools/', '/staging-seller-profit/')}).ok, 'staging URL rejected');
check(!audit({...doc, body: doc.body.split('## Sources')[0]}).ok, 'missing sources rejected');
check(!audit({...doc, body: doc.body.replace('not affiliated with', 'related to')}).ok, 'missing disclaimer rejected');
check(audit({...doc, body: doc.body.replace('## Sources', '## Sumber').replace('not affiliated with','tidak berafiliasi dengan')}).ok, 'original Indonesian rules retained');
check(!blog.audit(doc, [{slug:'another', keyword:doc.keyword}]).ok, 'duplicate keyword rejected');

check(cents('$1,230.56') === 123056 && cents('−$0.52') === -52, 'USD parsing');
for (const bad of ['NaN','', '$1,2.33','1.005','Rp 19000','--','Infinity']) {
  check(advice(bad,'5') === '', 'ignore unreliable output ' + bad);
}
check(advice('$9.96','2.50').includes('$12.46'), 'default result');
check(advice('$1.70','5').includes('$6.70'), 'article order');
check(advice('-$0.52','5').includes('$4.48'), 'coupon loss');
check(advice('$0.00','5').includes('at break-even'), 'zero contribution');
check(advice('-$5.00','5').includes('before ads'), 'zero ad limit');
check(advice('-$7.01','5').includes('lose about $2.01'), 'loss before ads');
check(advice('$5.00','-1') === '', 'negative spend');
check(advice('$0.01','0.09').includes('$0.10'), 'integer cents');
// Minimal event fixture tests the actual mount function, separate from layout verification.
function simulateDashboard() {
  let start, note, refresh, onJump, selected = 0, invalid = false;
  const parent = { querySelector: () => amount };
  const amount = {textContent: '$9.96'};
  const ads = {value: '2.5'};
  const price = {focus() {}, select() {selected++;}};
  const form = {id:'calcForm', elements: {namedItem: k => k === 'price' ? price : ads},
    querySelector: () => invalid, scrollIntoView() {}};
  const output = {hidden:false, after(el) { note = el; },
    querySelectorAll: () => [{textContent: 'Profit / unit', parentElement: parent}]};
  const root = {querySelector: k => k === '#calcForm' ? form : k === '#calcOut' ? output : start,
    prepend(el) { start = el; }};
  const document = {createElement: () => ({
    setAttribute() {}, append() {}, addEventListener(_, fn) { onJump = fn; }
  })};
  class Observer {constructor(fn) {refresh = fn;} observe() {}}
  const hook = new Function('document', 'MutationObserver', 'advice', 'return (' + mount.toString() + ')')(document, Observer, advice);
  hook(root);
  check(note.textContent.includes('$12.46'), 'initial explanation');
  const initial = start;
  hook(root);
  check(initial === start, 'no duplicate buttons');
  onJump();
  check(selected === 1, 'focus and select price');
  amount.textContent = '-$0.52';
  ads.value = '5';
  refresh();
  check(note.textContent.includes('$4.48'), 'decision changes');
  invalid = true;
  refresh();
  check(note.hidden && !note.textContent, 'no result on invalid input');
  invalid = false;
  output.hidden = true;
  refresh();
  check(note.hidden, 'honor hidden results');
  output.hidden = false;
  refresh();
  check(!note.hidden, 'recover after correction');
}
simulateDashboard();

const index = '<head><title>Seller Profit Intelligence</title><meta name="robots" content="noindex,nofollow"></head>' +
  '<body><main id="content"></main>Staging build<script src="app.js"></script></body>';
const app = 'calcForm calcOut kpi-label kpi-value adCost price';
const patch = prepare(index, app);
check(patch.includes('noindex,nofollow') && patch.indexOf('profit-overview.js') > patch.indexOf('app.js'), 'preserve noindex and script order');
check(patch.includes('profit-overview.css'), 'stylesheet linked');
for (const [html, js] of [[index.replace('noindex','index'),app], [index.replace('Staging build',''),app], [index,''], [patch,app]]) {
  let blocked = false;
  try { prepare(html, js); } catch { blocked = true; }
  check(blocked, 'refuse mismatched or duplicate patch');
}
const css = read('profit-overview.css');
check(/#content #calcForm/.test(css) && /#content #calcOut > \.grid/.test(css), 'scope grid rules');
check(/max-width: 640px[\s\S]*grid-template-columns: minmax\(0, 1fr\) !important/.test(css), 'override inline four-column mobile grid');
check(!/overflow-x:\s*hidden/.test(css), 'never mask horizontal overflow');
console.log(passed + ' checks passed. Draft words ' + result.words + ', errors ' + result.errs + ', warnings ' + result.warns);
console.log(result.checks.filter(c => !c.ok).map(c => c.id).join(', '));
