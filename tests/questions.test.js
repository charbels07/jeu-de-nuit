/* node tests/questions.test.js : every answer and every spelling must give its own answer, with no doubles */
const fs=require('fs'),path=require('path'),{bank}=require('../build.js');
const{parse,find,norm}=new Function(fs.readFileSync(path.join(__dirname,'../src/match.js'),'utf8')+';return{parse,find,norm}')();
let bad=0,n=0;const say=s=>{bad++;console.log(s)};
for(const raw of bank()){const q=parse(raw),own=new Map();
  for(const a of q.ans)for(const k of a.keys){n++;if(own.has(k)&&own.get(k)!==a)say(`[${raw[0]}] ${raw[1]}: "${k}" = ${own.get(k).fr} (${own.get(k).pts}) & ${a.fr} (${a.pts})`);else own.set(k,a)}
  for(const a of q.ans)for(const w of new Set([a.fr,a.en])){const f=find(q,w);if(f.lv!==2||f.a!==a&&!own.has(norm(w)))say(`[${raw[0]}] ${raw[1]}: "${w}" -> ${f.a?.fr}`)}}
console.log(`${bank().length} questions, ${n} spellings, ${bad} problem(s)`);process.exit(bad?1:0);
