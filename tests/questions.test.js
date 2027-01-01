/* node tests/questions.test.js : every answer and every spelling must give its own answer, with no doubles */
const fs=require('fs'),path=require('path'),{bank}=require('../build.js');
const{parse,find,norm,words,translate}=new Function(fs.readFileSync(path.join(__dirname,'../src/match.js'),'utf8')+';return{parse,find,norm,words,translate}')();
let bad=0,n=0;const say=s=>{bad++;console.log(s)};
for(const raw of bank()){const q=parse(raw),own=new Map();
  for(const a of q.ans)for(const k of a.keys){n++;if(own.has(k)&&own.get(k)!==a)say(`[${raw[0]}] ${raw[1]}: "${k}" = ${own.get(k).fr} (${own.get(k).pts}) & ${a.fr} (${a.pts})`);else own.set(k,a)}
  for(const a of q.ans)for(const w of new Set([a.fr,a.en])){const f=find(q,w);if(f.lv!==2||f.a!==a&&!own.has(norm(w)))say(`[${raw[0]}] ${raw[1]}: "${w}" -> ${f.a?.fr}`)}}
/* a question written in one language takes answers in the other, and one or many are the same */
{const D=words(bank().map(parse)),q=(...l)=>translate({ans:l.map(w=>({fr:w,en:w,keys:[norm(w)]}))},D),is=(Q,t,w)=>{const f=find(Q,t);if(f.a?.fr!==w||f.lv!==2)say(`own question: "${t}" -> ${f.a?.fr}, not ${w}`)};
  const f=q('Cheval','Souris','Cerise','Pomme de terre','Cèdre','Loup'),e=q('Horse','Mouse','Potato','Cedar','Wolf');
  is(f,'horse','Cheval');is(f,'horses','Cheval');is(f,'mice','Souris');is(f,'potatoes','Pomme de terre');is(f,'a cedar','Cèdre');is(f,'chevaux','Cheval');is(f,'wolves','Loup');is(e,'cheval','Horse');is(e,'souris','Mouse');is(e,'des pommes de terre','Potato');is(e,'loups','Wolf');
  /* the 10 of every board must be there, each found in both languages */
  for(const raw of bank()){const Q=parse(raw),l=Q.ans.slice(0,10);if(l.length<10)say(`[${raw[0]}] ${raw[1]}: only ${l.length} answers`);for(const a of l)for(const w of[a.fr,a.en,a.fr.toUpperCase(),'the '+a.en])if(find(Q,w).a!==a)say(`[${raw[0]}] ${raw[1]}: "${w}" is not ${a.fr}`);}}
console.log(`${bank().length} questions, ${n} spellings, ${bad} problem(s)`);process.exit(bad?1:0);
