import {BaseGame} from "./base.js";
export class Runner extends BaseGame{
 start(){super.start();this.y=250;this.v=0;this.obs=[];this.spawn=0;this.time=40;this.speed=2}
 onPointer(e){if(e.type==="down"&&!this.over&&this.y>=249){this.v=-5;this.audio?.jump?.()}}
 update(dt){super.update(dt);if(this.over)return;this.v+=.25*dt*60;this.y+=this.v*dt*60;if(this.y>250){this.y=250;this.v=0}this.spawn-=dt;if(this.spawn<=0){this.obs.push({x:190});this.spawn=Math.max(.65,1.5-this.score*.01)}for(const o of this.obs){o.x-=this.speed*dt*60;if(o.x<30&&o.x>15&&this.y>225)this.end();if(o.x<20&&!o.p){o.p=true;this.score++}}this.obs=this.obs.filter(o=>o.x>-20);this.speed+=dt*.025}
 render(){super.render();let c=this.ctx;c.fillStyle="#6b9a6b";c.fillRect(0,270,180,50);this.drawPet(16,this.y-15,.62,this.v<0?"jump":"run");c.fillStyle="#9be2a2";this.obs.forEach(o=>c.fillRect(o.x,245,14,25))}
}
