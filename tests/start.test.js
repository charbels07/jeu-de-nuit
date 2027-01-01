/* node tests/start.test.js [folder for pictures] : the program that serves the game, games saved by older versions, and the chief's own questions */
const{chromium}=require('playwright'),{spawn,execFileSync}=require('child_process'),http=require('http'),fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert');const pics=process.argv[2],K='scoutillion-v2';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scout-')),bin=path.join(dir,'srv');execFileSync('go',['build','-o',bin,'.'],{cwd:path.join(__dirname,'../server'),stdio:'inherit'});
(async()=>{const env={...process.env,SCOUT_NO_BROWSER:'1'},srv=spawn(bin,{env}),b=await chromium.launch(),errs=[];
try{const url=await new Promise((ok,no)=>{let s='';srv.stdout.on('data',d=>{const m=(s+=d).match(/http:\/\/localhost:\d+\//);if(m)ok(m[0])});setTimeout(()=>no(Error('no server')),5000)});
  /* a second start finds the open game; other computers cannot reach it */
  assert.match(execFileSync(bin,{env}).toString(),/deja ouvert/);
  const lan=Object.values(os.networkInterfaces()).flat().find(a=>a.family==='IPv4'&&!a.internal);
  if(lan)assert.equal(await new Promise(ok=>http.get({host:lan.address,port:new URL(url).port,timeout:1500},()=>ok('open')).on('error',()=>ok('closed')).on('timeout',()=>ok('closed'))),'closed');
  const p=await b.newPage({viewport:{width:1366,height:768}});p.setDefaultTimeout(9000);p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.dismiss());await p.goto(url+'host');assert.equal(p.url(),url);
  const load=async s=>{await p.evaluate(([K,s])=>localStorage.setItem(K,JSON.stringify(s)),[K,s]);await p.reload();await p.waitForSelector('#panel h1')},st=()=>p.evaluate(K=>JSON.parse(localStorage.getItem(K)),K);
  /* saved in the middle of the removed game: back to the start, with the chief's questions and choices */
  const own={id:'own:1',pack:'mine',fr:'Un chef de la troupe',en:'',ans:[{t:'Akela / chef',p:10},{t:'Baloo',p:25}]},old={lang:'fr',snd:false,teams:[{n:'Loups',s:90},{n:'',s:0}],packs:['scout','mine'],cust:[own],off:['x'],used:[],qs:['own:1'],i:0};
  for(const s of[{...old,scr:'think',mode:'phone',pv:3},{...old,scr:'ready',pv:2},{...old,scr:'setup',mode:'paper',pv:3,save:{...old,scr:'reveal',mode:'paper'}},{...old,scr:'lobby',mode:'phone',qs:[]}]){await load(s);const n=await st();assert.equal(n.scr,'setup');assert.equal(n.cust.length,1);assert.deepEqual(n.off,['x']);assert.equal(n.mode,undefined);assert.equal(await p.$$eval('.teams b',l=>l.length),5);assert.equal(await p.$('[data-do=resume]'),null)}
  /* the removed scouting category: its games stop, the chief's questions in it move to "Ma Troupe" */
  await load({...old,pv:3,scr:'setup',packs:['scout'],cust:[{...own,pack:'scout'}]});{const n=await st();assert.equal(n.cust[0].pack,'mine');assert(!n.packs.includes('scout')&&n.packs.length);assert.equal(await p.$('#pack-scout'),null)}
  await load({...old,pv:3,scr:'setup',mode:'paper',off:['own:1']});
  /* write a question, then play it */
  await p.click('[data-do=edit]');await p.click('[data-do=newq]');await p.fill('#ff','Un jeu de nuit');await p.fill('#ft0','Drapeau / le drapeau');await p.fill('#ft1','Cheval');if(pics)await p.screenshot({path:pics+'/s1form.png'});await p.click('[data-do=savq]');assert.equal((await st()).cust.length,2);if(pics)await p.screenshot({path:pics+'/s2edit.png'});await p.click('[data-do=home2]');
  for(const c of(await st()).packs)if(c!=='mine')await p.click('#pack-'+c);await p.click('[data-do=start]');await p.click('[data-cat=mine]');await p.waitForSelector('#bi:enabled',{timeout:16000});const n=await st();assert.equal(n.rd.pack,'mine');await p.fill('#bi',n.rd.l[0].fr);await p.press('#bi','Enter');assert.equal((await st()).teams[0].s,10);
  /* only written in French, found in English */
  assert.equal(n.rd.l[1].fr,'Cheval');await p.fill('#bi','horses');await p.press('#bi','Enter');assert.equal((await st()).teams[0].s,30)
  assert.equal(await p.textContent('#snd'),'Son coupé');
  /* stop, then take the game up again */
  await p.click('#quit');await p.click('#quit');await p.click('[data-do=resume]');assert.equal((await st()).teams[0].s,30);await p.waitForSelector('.tile.open');
  /* no category at all */
  await p.click('#quit');await p.click('#quit');await p.click('#pack-mine');assert.match(await p.textContent('#msg'),/catégorie/);await p.click('[data-do=start]');assert.equal((await st()).scr,'setup');
  /* the last screen */
  const e=n.teams.map((t,i)=>({n:'',s:[340,120,0,510,260][i]}));await load({...n,scr:'end',teams:e});assert.match(await p.textContent('h1'),/Pandas gagne/);await p.waitForTimeout(1600);if(pics)await p.screenshot({path:pics+'/s3end.png'});
  assert.deepEqual(errs,[]);console.log('program, old saves and own questions: fine')}finally{srv.kill();await b.close();fs.rmSync(dir,{recursive:true})}})().catch(e=>{console.error(e);process.exit(1)});
