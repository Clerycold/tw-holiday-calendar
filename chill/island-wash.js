(function(global){
  'use strict';
  const clamp=n=>Math.max(0,Math.min(1,n));
  class IslandWaveExit {
    constructor({reducedMotion=false}={}){this.reducedMotion=reducedMotion;this.duration=reducedMotion?1.2:5.2;this.resetVisit();}
    resetVisit(){this.phase='idle';this.elapsed=0;this.origin=null;this.caught=false;this.captureAt=0;this.deadline=null;this.armed=false;}
    watch(deadline,now){
      if(this.phase!=='idle')return false;
      if(!Number.isFinite(deadline)){this.deadline=null;this.armed=false;return false;}
      // Returning to an already elapsed timer must leave the new visitor's avatar intact.
      if(deadline!==this.deadline){this.deadline=deadline;this.armed=deadline>now;return false;}
      if(this.armed&&now>=deadline){this.armed=false;return true;}
      return false;
    }
    start(origin){
      if(this.phase!=='idle')return false;
      this.origin={x:origin.x,y:origin.y};this.elapsed=0;this.caught=this.reducedMotion;this.captureAt=0;this.phase='sweeping';return true;
    }
    get progress(){return clamp(this.elapsed/this.duration);}
    update(dt,{width,camera}){
      if(this.phase!=='sweeping')return;
      this.elapsed+=Math.max(0,dt);
      const front=-70+(width+170)*this.progress;
      const personX=camera.x+this.origin.x*camera.scale;
      if(!this.caught&&front>=personX-4){this.caught=true;this.captureAt=this.elapsed;}
      if(this.elapsed>=this.duration){this.phase='gone';this.caught=true;}
    }
    draw(g,{camera,drawAvatar}){
      if(this.phase!=='sweeping')return;
      const w=g.canvas.width,h=g.canvas.height,p=this.progress;
      if(this.reducedMotion){
        g.save();g.globalAlpha=Math.sin(p*Math.PI)*.18;g.fillStyle='#d6f7e7';g.fillRect(0,0,w,h);g.restore();
        g.save();g.globalAlpha=1-p;g.translate(camera.x,camera.y);g.scale(camera.scale,camera.scale);drawAvatar(g);g.restore();return;
      }
      const front=-70+(w+170)*p,band=Math.max(66,w*.23),phase=this.elapsed*4;
      g.save();
      for(let y=0;y<h;y+=4){
        const curl=Math.round(Math.sin(y/17+phase)*5+Math.sin(y/43-phase*.7)*4),edge=Math.round(front+curl);
        g.fillStyle='#61b9b3c4';g.fillRect(edge-band,y,band-13,4);
        g.fillStyle='#91ddc8dd';g.fillRect(edge-23,y,16,4);
        g.fillStyle='#e7fff0';g.fillRect(edge-9,y,8,4);
        g.fillStyle='#fbffef';g.fillRect(edge-3,y,4,3);
        if((Math.floor(y/4)%5)===0){g.fillStyle='#d5fae9';g.fillRect(edge-31,y-1,8,2);}
      }
      // Pixel curls on the crest make the wave feel like rolling foam.
      for(let y=16;y<h+20;y+=35){
        const x=front-7+Math.sin(y/17+phase)*5;
        g.beginPath();
        for(let i=0;i<33;i++){const a=i*.24,r=11*(1-i/36);const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;i?g.lineTo(Math.round(px),Math.round(py)):g.moveTo(Math.round(px),Math.round(py));}
        g.strokeStyle='#f3ffec';g.lineWidth=2;g.stroke();
      }
      if(this.caught){
        const q=clamp((this.elapsed-this.captureAt)/Math.max(.1,this.duration-this.captureAt));
        const ox=camera.x+this.origin.x*camera.scale,oy=camera.y+this.origin.y*camera.scale;
        const x=ox+(w+65-ox)*(1-Math.pow(1-q,1.15)),y=oy+Math.sin(q*Math.PI*3)*10+q*24;
        g.save();g.translate(x,y);g.rotate(q*Math.PI*3.5);g.scale(camera.scale,camera.scale);g.translate(-this.origin.x,-this.origin.y);drawAvatar(g);g.restore();
        for(let i=0;i<8;i++){const bx=x-i*9,by=y+Math.sin(q*13+i)*8;g.fillStyle=i%2?'#f3fff0':'#b7ecda';g.fillRect(Math.round(bx),Math.round(by),2+i%2,2);}
      }
      g.restore();
    }
  }
  global.IslandWaveExit=IslandWaveExit;
  if(typeof module!=='undefined')module.exports=IslandWaveExit;
})(typeof window!=='undefined'?window:globalThis);
