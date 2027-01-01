import {Lock,LOCKS} from './sim.js';
for(const d of LOCKS){let n=0,T=0;for(let s=1;s<=6;s++){const l=new Lock(d,s);let t=0;while(t<40&&!l.open){const c=t%5;const F=c<.25?0:1.6;l.step(1/60,F,l.len*.55+l.len*.42*Math.sin(t*9),.1+.9*Math.sin(t*2.3)+.5*Math.sin(t*31),'rake');t+=1/60}if(l.open){n++;T+=t}}console.log(d.belt,`raked open ${n}/6`,n?(T/n).toFixed(1)+'s':'')}
