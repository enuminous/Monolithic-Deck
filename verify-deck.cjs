'use strict';
// Bounded source/model verifier; no network or third-party dependencies.
const fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8'),archive=JSON.parse(fs.readFileSync('scenario-model.json','utf8'));
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
new Function(script); // compile syntax only; no DOM runtime assertion
const split=script.indexOf('const $=id=>');
assert(split>0);
const {calculate,defaults,cfg}=new Function(script.slice(0,split)+'\nreturn {calculate,defaults,cfg};')();
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
const anchors=[...html.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length);
assert(anchors.every(x=>ids.includes(x)));
assert.equal((html.match(/<section class="slide"/g)||[]).length,23);
assert(!/<script[^>]*\bsrc=/i.test(html));
assert(!/<form\b|type="email"/i.test(html));
assert(html.includes('No legal clearance has been obtained.'));
assert(html.includes('No ownership or equity arrangement for Beth'));
assert.deepEqual(cfg,archive.cfg);
assert.deepEqual(defaults,archive.defaults);
const near=(a,b)=>Math.abs(a-b)<1e-5;
let checks=0;
function ok(b){assert(b);checks++}
for(const k of Object.keys(cfg)){
 assert.deepEqual(calculate(k,defaults),archive.scenarios[k]);
 for(let delay=0;delay<=3;delay++){
  const m=calculate(k,{...defaults,delay});
  ok(m.monthly.length===60&&m.annual.length===5);
  ok(m.annual.every((r,i)=>near(r.revenue-r.expense,r.operating)&&near(r.receipts-r.expense,r.netCash)&&near((i?m.annual[i-1].endingCash:0)+r.netCash,r.endingCash)));
  ok(m.annual.every((r,i)=>near((i?m.annual[i-1].ar:0)+r.revenue-r.receipts,r.ar)));
  ok(near(m.peakGap,Math.max(0,...m.monthly.map(r=>-r.cumulativeCash))));
  ok(m.annual.every(r=>r.audits<=r.scopes));
 }
}
const b=calculate('base',defaults);
ok(b.annual[0].revenue===25000);
ok(b.annual[0].expense===230000);
ok(calculate('base',{...defaults,volume:0}).annual.every(r=>r.revenue===0&&r.margin===null));
ok(calculate('base',{...defaults,delivery:125}).annual.every((r,i)=>r.operating<=b.annual[i].operating));
ok(near(calculate('base',{...defaults,delay:0}).annual.at(-1).endingCash,b.annual.reduce((s,r)=>s+r.operating,0)));
assert.equal(checks,archive.checks.length);
console.log('PASS: '+checks+' financial model assertions; default scenario parity; 23 sections; JS syntax; static anchors and disclosure checks.');
console.log('LIMIT: no browser runtime, legal, accounting, accessibility or independent technical audit.');
