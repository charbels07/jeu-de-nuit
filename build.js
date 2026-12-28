/* Builds the game: node build.js
   src/ + art/out/ + src/questions/*.txt -> dist/Scoutillion.html, server/host.html, server/phone.html, dist/Scoutillion.exe */
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const R=f=>path.join(__dirname,f),read=f=>fs.readFileSync(R(f),'utf8'),PTS=[10,25,45,65,85,100];
/* questions in the order the themes are shown in the game */
const PACKS=['scout','noel','nature','liban','culture','cuisine','sport','quotidien'];
function bank(){const out=[],err=[],ids=new Set();
  for(const f of fs.readdirSync(R('src/questions')))if(f.endsWith('.txt')&&!PACKS.includes(f.slice(0,-4)))err.push(`${f}: thème inconnu / unknown theme (${PACKS.join(', ')})`);
  for(const p of PACKS){let q=null;const file=`src/questions/${p}.txt`;if(!fs.existsSync(R(file)))continue;
    read(file).replace(/^\uFEFF/,'').split(/\r?\n/).forEach((l,i)=>{l=l.trim();const at=`${p}.txt:${i+1}`;if(!l)return;
      if(l[0]==='#'){const[fr,en]=l.slice(1).split('|').map(s=>s.trim());q=[p,fr,en||fr,['','','','','','']];if(!fr)err.push(at+': question vide / empty question');const id=p+':'+q[2];if(ids.has(id))err.push(`${at}: question en double / duplicate: ${q[2]}`);ids.add(id);out.push(q);return}
      const m=l.match(/^(\d+)\s*:\s*(.*)$/),k=m?PTS.indexOf(+m[1]):-1;if(!q||k<0){err.push(`${at}: ligne illisible / cannot read: ${l.slice(0,60)}`);return}
      const a=m[2].split(';').map(s=>s.trim().replace(/\s*([~/])\s*/g,'$1')).filter(Boolean);q[3][k]=[q[3][k],...a].filter(Boolean).join(';')})}
  for(const q of out)if(!q[3].some(Boolean))err.push(`${q[0]}.txt: pas de réponse / no answer: ${q[1]}`);
  if(err.length)throw Error('\n'+err.join('\n'));return out}
const art=(names,size)=>'const ART='+JSON.stringify(Object.fromEntries(names.map(n=>[n,'data:image/webp;base64,'+fs.readFileSync(R(`art/out/${n}.${size}.webp`)).toString('base64')])))+';';
const js=(...f)=>f.map(x=>'<script>'+x.replace(/<\/script/gi,'<\\/script')+'</script>').join('\n');
const PICS=['far','mid','wood','wall','tree','treesnow','moon','milky','tent'];
function pages(){const B='const BANK='+JSON.stringify(bank())+';',fonts=read('src/fonts.css');
  const host=`<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>Scoutillion</title><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="Jeu de culture générale pour patrouilles scoutes : plus la réponse est rare, plus on grimpe.">
<style>${fonts}${read('src/host.css')}</style></head><body>
${read('src/host.body.html')}
${js(read('src/qrcode.js'),B,art([...PICS,'scene'],'big'),read('src/match.js'),read('src/fx.js'),read('src/totem.js'),read('src/cine.js'),read('src/host.js'))}
</body></html>
`;
  const phone=`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Scoutillion</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#071a3a">
<style>${fonts}${read('src/phone.css')}</style></head><body><canvas id="sky" aria-hidden="true"></canvas><main><header><span>Scoutillion</span><button id="lang"></button></header><div id="net" role="status"></div><div id="body"></div></main>
${js(art(PICS,'small'),read('src/match.js'),read('src/fx.js'),read('src/totem.js'),read('src/cine.js'),read('src/phone.js'))}
</body></html>
`;return{host,phone}}
module.exports={bank,pages};
if(require.main===module){const{host,phone}=pages(),n=bank().length;fs.mkdirSync(R('dist'),{recursive:true});
  fs.writeFileSync(R('dist/Scoutillion.html'),host);fs.writeFileSync(R('server/host.html'),host);fs.writeFileSync(R('server/phone.html'),phone);
  console.log(`${n} questions, host ${host.length>>10} KB, phone ${phone.length>>10} KB`);
  if(!process.argv.includes('--html')){execFileSync('go',['build','-trimpath','-ldflags','-s -w','-o',R('dist/Scoutillion.exe'),'.'],{cwd:R('server'),env:{...process.env,GOOS:'windows',GOARCH:'amd64',CGO_ENABLED:'0'},stdio:'inherit'});console.log('dist/Scoutillion.exe',fs.statSync(R('dist/Scoutillion.exe')).size>>10,'KB')}}
