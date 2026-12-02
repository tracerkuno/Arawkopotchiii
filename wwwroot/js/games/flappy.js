import {BaseGame} from "./base.js";
export class Flappy extends BaseGame{
 start(){super.start();this.y=150;this.v=0;this.pipes=[];this.spawn=0;this.time=35}
 onPointer(e){if(e.type==="down"&&!this.over){this.v=-3.2;this.audio?.pop?.()}}
 update(dt){super.update(dt);if(this.over)return;this.v+=.18*dt*60;this.y+=this.v*dt*60;this.spawn-=dt;if(this.spawn<=0){this.pipes.push({x:190,gap:100+Math.random()*70,passed:false});this.spawn=1.5}for(const p of this.pipes){p.x-=1.8*dt*60;if(p.x<25&&!p.passed){p.passed=true;this.score++}if(p.x<35&&p.x>15&&(this.y<p.gap-35||this.y>p.gap+35))this.end()}this.pipes=this.pipes.filter(p=>p.x>-30);if(this.y<0||this.y>300)this.end()}
 render(){super.render();let c=this.ctx;c.fillStyle="#6bd8a5";for(const p of this.pipes){c.fillRect(p.x,25,18,p.gap-60);c.fillRect(p.x,p.gap+35,18,290-p.gap)}this.drawPet(13,this.y-19,.62,"jump")}
}
