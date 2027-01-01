/* node tests/wheel.test.js [folder for pictures] : plays the wheel game on the stand-alone page */
const{chromium}=require('playwright'),assert=require('assert'),path=require('path');const pics=process.argv[2];
(async()=>{const b=await chromium.launch(),errs=[];try{const p=await b.newPage({viewport:{width:1366,height:768}});p.setDefaultTimeout(9000);p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.dismiss());
const shot=n=>pics&&p.screenshot({path:`${pics}/${n}.png`}),st=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('scoutillion-v2'))),say=async x=>{await p.fill('#bi',x);await p.press('#bi','Enter')},open=()=>p.waitForSelector('#bi:enabled',{timeout:16000});
await p.goto('file://'+path.join(__dirname,'../dist/ScoutFeud.html'));await p.waitForTimeout(600);await shot('w1setup');
/* always the five patrols; two are enough for the rest of this test */
assert.deepEqual(await p.$$eval('.teams b',l=>l.map(b=>b.textContent)),['Requins','Faucons','Bisons','Pandas','Léopards']);assert.equal(await p.$('.teams input,.teams button'),null);await p.click('#wr-1');await p.click('[data-do=start]');await p.evaluate(()=>{const k='scoutillion-v2',s=JSON.parse(localStorage.getItem(k));s.teams.length=2;localStorage.setItem(k,JSON.stringify(s))});await p.reload();await p.waitForTimeout(700);await shot('w2wheel');
await p.click('#sp');await p.waitForTimeout(6000);await shot('w3land');await open();let s=await st();
assert.equal(s.turn,0);assert(s.rd.l.length<=10);const L=s.rd.l,sum=L.reduce((n,_,i)=>n+(i+1)*10,0);
/* the board is the 10 most common answers; an English word opens a French answer */
assert.deepEqual(L.map(a=>a.fr),await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('scoutillion-v2'));return BANK.map(parse).find(q=>q.id===s.qs[s.i]).ans.slice(0,10).map(a=>a.fr)}));
await say(L[0].en);await say(L[0].fr);assert.equal((await st()).teams[0].s,10);await say('zzqqwwkk');await p.waitForTimeout(400);await shot('w4no');
/* a wrong answer: X, next patrol; undo gives the turn back */
await p.waitForFunction(()=>JSON.parse(localStorage.getItem('scoutillion-v2')).turn===1);await open();await p.click('#un');assert.equal((await st()).turn,0);
await say(L[2].en);assert.equal((await st()).teams[0].s,40);await p.click('#un');assert.equal((await st()).teams[0].s,10);await say(L[2].fr);await p.waitForTimeout(700);await shot('w5board');
/* true, but not one of the 10: X as well */
const off=await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('scoutillion-v2')),q=BANK.map(parse).find(q=>q.id===s.qs[s.i]),l=s.rd.l.map(a=>a.fr);return q.ans.find(a=>!l.includes(a.fr))?.fr});
if(off){await say(off);await p.waitForSelector('.cross');assert.equal((await st()).teams[0].s,40);await p.waitForFunction(()=>JSON.parse(localStorage.getItem('scoutillion-v2')).turn===1);await open();await p.click('#un');assert.equal((await st()).turn,0)}
/* points can go to another patrol, before or after */
await p.click('[data-to="1"]');await say(L[1].fr);assert.deepEqual((await st()).teams.map(e=>e.s),[40,20]);await p.click('[data-by="1"]');assert.deepEqual((await st()).teams.map(e=>e.s),[60,0]);
/* the clock runs out: the next patrol takes over, and what was being typed still counts */
await p.evaluate(()=>{const n=Date.now;const o=n()+1e5;Date.now=()=>n()+1e5});await p.waitForFunction(()=>JSON.parse(localStorage.getItem('scoutillion-v2')).turn===1);await p.waitForTimeout(400);await shot('w6next');await open();
/* a reload keeps the board */
await p.reload();await p.click('#pz');await open();s=await st();assert.equal(s.turn,1);assert.equal(s.teams[0].s,60);
for(const a of L.filter((_,i)=>i>2))await say(a.fr);s=await st();assert(s.rd.full);assert.equal(s.teams[1].s,sum-60);await p.waitForTimeout(900);await shot('w7full');
await p.click('[data-do=rank]');await p.waitForTimeout(1700);await shot('w8score');await p.click('[data-do=wnext]');assert.match(await p.textContent('.wt h1'),/Faucons/);
/* this time the patrol chooses its category */
await p.click('[data-cat=cuisine]');await open();s=await st();assert.equal(s.rd.pack,'cuisine');assert.equal(s.turn,1);assert.notEqual(s.qs[0],s.qs[1]);
/* nobody finds anything for a two whole turns of the patrols: the answers are shown */
for(let i=0;i<4;i++){await open();await p.click('[data-do=bpass]')}await p.waitForSelector('.tile.lost');await p.waitForTimeout(600);await shot('w9lost');
await p.click('[data-do=rank]');await p.click('[data-do=wnext]');await p.waitForSelector('.pod');assert.deepEqual(errs,[]);console.log('wheel game played, no page error')}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
