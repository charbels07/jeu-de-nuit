/* node tests/play.test.js [folder for pictures]
   Starts the server and plays a real game: one big screen, three phones. Then checks that the server reads answers like the page does. */
const{chromium,devices}=require('playwright'),{spawn,execFileSync}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert'),{bank}=require('../build.js');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'scout-')),bin=path.join(dir,'srv'),pics=process.argv[2];
execFileSync('go',['build','-o',bin,'.'],{cwd:path.join(__dirname,'../server'),stdio:'inherit'});
const J=(u,b,h={})=>fetch(u,{method:b?'POST':'GET',headers:h,body:b?JSON.stringify(b):undefined});
(async()=>{const srv=spawn(bin,{env:{...process.env,SCOUT_NO_BROWSER:'1'}});let base;const br=await chromium.launch(),errs=[];
try{base=await new Promise((ok,no)=>{let s='';srv.stdout.on('data',d=>{s+=d;const m=s.match(/(http:\/\/localhost:\d+)\/host/);if(m)ok(m[1])});setTimeout(()=>no(Error('no server')),5000)});
  const M=new Function(fs.readFileSync(path.join(__dirname,'../src/match.js'),'utf8')+';return{parse,find,norm}')();
  /* only this PC may drive the game */
  assert.equal((await J(base+'/api/host/players')).status,403);assert.equal((await J(base+'/api/join',{id:'abcdefgh',name:'X',team:0})).status,400);
  const shot=(p,n)=>pics&&p.screenshot({path:`${pics}/${n}.png`});
  const open=async(o,url,n)=>{const p=await(await br.newContext(o)).newPage();p.on('pageerror',e=>errs.push(n+': '+e.message));await p.goto(url);return p};
  const host=await open({viewport:{width:1366,height:768}},base+'/host','host');
  await host.evaluate(()=>{for(let i=0;i<3;i++)document.querySelector('[data-do=del]').click()});
  await host.click('#mode-phone');await host.click('[data-do=start]');await host.waitForSelector('#qr svg');
  const phones=await Promise.all(['Rita','Karim','Lea'].map(async(n,i)=>{const p=await open(devices[i?'Pixel 7':'iPhone SE'],base+'/',n);await p.waitForSelector('#nm');if(!i)await shot(p,'p1join');await p.fill('#nm',n);await p.locator('.pat label').nth(i?1:0).click();await p.click('#jf .go');return p}));
  await host.waitForFunction(()=>document.querySelectorAll('.nm').length===3);await host.waitForTimeout(700);await shot(host,'h1lobby');await shot(phones[0],'p2wait');
  await host.click('[data-do=launch]');await host.click('[data-joker="0"]');await host.waitForTimeout(500);await shot(host,'h2ready');
  await host.click('[data-do=show]');for(const p of phones)await p.waitForSelector('#an',{timeout:8000});
  const fr=await host.textContent('#panel h1'),cur=M.parse(bank().find(b=>b[1]===fr));
  const top=cur.ans.filter(a=>a.pts===100).sort((a,b)=>b.fr.length-a.fr.length)[0]||cur.ans.at(-1),mid=cur.ans.filter(a=>a.pts===45&&a.fr.length>5)[0]||cur.ans.find(a=>a.fr.length>5&&a!==top);
  await phones[0].fill('#an',top.fr);await shot(phones[0],'p3think');await phones[0].click('#af .go');await phones[0].waitForFunction(()=>!document.querySelector('#an'));
  /* a spelling mistake is offered, then accepted */
  const typo=mid.fr.slice(0,-1)+(mid.fr.at(-1)==='x'?'k':'x');const near=M.find(cur,typo);
  await phones[1].fill('#an',typo);await phones[1].click('#af .go');await phones[1].waitForSelector(near.lv===1?'[data-yes]':'.cen',{timeout:3000});await shot(phones[1],'p4near');if(near.lv===1)await phones[1].click('[data-yes]');
  /* an unknown answer goes to the chief */
  await phones[2].fill('#an','zzqqwwkk');await phones[2].click('#af .go');await phones[2].click('[data-ask]');
  await host.waitForSelector('[data-do=climbnow]',{timeout:8000});await host.selectOption('#jq0','65');await host.click('[data-do=climbnow]');
  await phones[0].waitForSelector('#cine .skip');await phones[0].waitForTimeout(3300);await shot(phones[0],'p5climb');await shot(host,'h3climb');
  await host.waitForSelector('#cine',{state:'detached',timeout:25000});await phones[0].waitForSelector('#cine',{state:'detached',timeout:12000});await host.waitForTimeout(500);await shot(host,'h4reveal');await shot(phones[0],'p6reveal');
  assert.equal(await phones[0].textContent('.pts'),'+'+top.pts*2);
  assert.deepEqual(await host.$$eval('.tp .big',l=>l.map(e=>e.textContent)),['+'+top.pts*2,'+'+Math.round((near.a.pts+65)/2)]);
  /* kicked players are out, and the end screen comes */
  await host.click('[data-do=next]');await host.click('#quit');await host.click('#quit');await host.waitForSelector('[data-do=resume]');await host.click('[data-do=start]');await host.waitForSelector('.nm');await host.locator('.nm').first().click();await phones[0].waitForSelector('#nm',{timeout:5000});
  assert.deepEqual(errs,[]);console.log('game played: host + 3 phones, no page error');
  /* the same rules in Go and in JavaScript */
  await host.close();const H={'X-Scout':'1'},pub={phase:'think',qk:'',teams:[]};let n=0,rnd=7;const R=k=>(rnd=(rnd*48271)%2147483647)%k;
  for(const b of bank()){const q=M.parse(b),qk='t'+n;await J(base+'/api/host/state',{phase:'think',qk,left:9e6,teams:1,res:{},keys:q.ans.map(a=>({Fr:a.fr,En:a.en,K:a.keys})),pub},H);
    await Promise.all([...Array(24)].map(async(_,i)=>{const id='tester'+String(i).padStart(4,'0');await J(base+'/api/join',{id,name:'t',team:0});const a=q.ans[R(q.ans.length)],k=[a.fr,a.en,...a.keys][R(2+a.keys.length)],c=R(k.length);
      const x=[k,k.slice(0,c)+k.slice(c+1),k.slice(0,c)+'e'+k.slice(c),'un '+k+' rouge',k+'s',k.slice(0,3)][i%6],f=M.find(q,x),r=await(await J(base+'/api/answer',{id,qk,x,n:M.norm(x),final:true})).json();n++;
      assert.equal(r.is,['no','close','yes'][f.lv],`${b[1]}: "${x}"`);if(f.lv===1)assert.equal(r.fr,f.a.fr,x)}))}
  console.log(n+' answers read the same way by the server and the page')
}finally{await br.close();srv.kill();fs.rmSync(dir,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exit(1)});
