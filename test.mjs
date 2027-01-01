import {Lock,LOCKS,Picker,grams} from './sim.js';
const TOOL=process.argv[6]||'short';
const run=(def,seed,F,push,T=150)=>{const l=new Lock(def,seed),b=new Picker(l,F,push);let t=0,maxA=0,fs=0,cr=0,ev=[];while(t<T&&!l.open){const a=b.step(1/60);const s=l.s;l.step(1/60,...a,TOOL);if(l.pins.some(p=>p.state==='false')){fs=1;if(a[0]>.5&&l.s<s-.004)cr=1}t+=1/60;ev.push(...l.take())}
 if(!isFinite(l.s))throw Error('NaN');return{open:l.open,t,fs,cr,ov:l.oversets,dr:l.drops,l}};
if(process.argv[2]==='why'){const[,,,d,s,F,p]=process.argv;const r=run(LOCKS[+d],+s,+F,+p,60);console.log(r.open,r.t,r.l.s,r.l.pins.map(p=>[p.type,p.state,p.m.toFixed(3),p.N.toFixed(2),(p.k+p.K-6.35).toFixed(3),(p.d-6.35).toFixed(3)].join(' ')));process.exit()}
const [F,push,lo=0,hi=8]=process.argv.slice(2).map(Number);let out=`F=${F}N (${grams(F).toFixed(0)}g) push=${push}N\n`;
for(const d of LOCKS.slice(lo,hi)){const rs=Array.from({length:5},(_,s)=>run(d,s+1,F,push,90)),o=rs.filter(r=>r.open);
 out+='  '+d.belt.padEnd(7)+`open ${o.length}/5  avg ${(o.reduce((a,r)=>a+r.t,0)/o.length||0).toFixed(1)}s falseSet ${rs.filter(r=>r.fs).length} counterRot ${rs.filter(r=>r.cr).length} oversets ${rs.reduce((a,r)=>a+r.ov,0)} drops ${rs.reduce((a,r)=>a+r.dr,0)}\n`}console.log(out)
