/* Reading answers. Shared by the big screen, the phones and the tests (the server follows the same rules in main.go) */
const PTS=[0,10,25,45,65,85,100];
const norm=s=>s.toLowerCase().normalize('NFD').replace(/œ/g,'oe').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/^((l|d|le|la|les|un|une|des|du|de|the|a|an|el|al) )+(?=.)/,'');
const parse=q=>({id:q[0]+':'+q[2],pack:q[0],fr:q[1],en:q[2],ans:q[3].flatMap((t,i)=>t.split(';').filter(Boolean).map(a=>{const [l,...al]=a.split('/'),[fr,en=fr]=l.split('~');return{fr,en,pts:PTS[i+1],keys:[...new Set([fr,en,...al,fr.replace(/\(.*?\)/,'')].map(norm))].filter(Boolean)}}))});
function dist(a,b){const d=[...Array(a.length+1)].map((_,i)=>[i]);for(let j=0;j<=b.length;j++)d[0][j]=j;for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]!==b[j-1]));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1)}return d[a.length][b.length]}
/* how a word sounds: Cristofe = Christophe */
const fold=s=>s.replace(/ph/g,'f').replace(/qu/g,'k').replace(/h/g,'').replace(/[cq]/g,'k').replace(/y/g,'i').replace(/z/g,'s').replace(/(.)\1+/g,'$1');
/* lv 2: on the list, 1: close to an answer, 0: unknown */
function find(q,txt){const x=norm(txt);let a=null,sc=0;if(x)for(const e of q.ans)for(const k of e.keys){let v=0;const n=Math.min(x.length,k.length);
  if(k===x)v=1000;else if(k.length>3&&(' '+x+' ').includes(' '+k+' '))v=500+k.length;else if(x+'s'===k||x===k+'s')v=500;else if(n>3){const d=Math.min(dist(x,k),dist(fold(x),fold(k)));if(d<=(n>11?3:n>6?2:1))v=400-d*10}
  if(v>sc){sc=v;a=e}}return{a,lv:sc>=500?2:sc?1:0}}
