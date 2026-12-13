(function(global){
  'use strict';
  const W=128,H=92;
  function makeCanvas(){const c=document.createElement('canvas');c.width=W;c.height=H;return c;}
  function create(root,{reducedMotion=false}={}){
    if(!root.hasAttribute('data-ocean-effect'))return null;
    const glyphs=Array.from(root.querySelectorAll('.countdown-digits > div')).map((group,index)=>{
      const value=group.querySelector('strong'),canvas=makeCanvas(),mask=makeCanvas(),texture=makeCanvas();
      canvas.className='ocean-number';canvas.setAttribute('aria-hidden','true');
      value.classList.add('ocean-value');group.insertBefore(canvas,value);
      return{value,index,canvas,ctx:canvas.getContext('2d'),mask,m:mask.getContext('2d'),texture,t:texture.getContext('2d'),last:''};
    });
    function font(effect){return effect==='vortex'?'italic bold 68px Georgia,serif':'bold 68px "Trebuchet MS",sans-serif';}
    function letters(g,value,effect,operation='fillText'){
      g.font=font(effect);g.textAlign='center';g.textBaseline='alphabetic';g[operation](value,64,70,114);
    }
    function spiral(g,x,y,phase,radius,color,width){
      g.beginPath();
      for(let i=0;i<=115;i++){const a=i*.13+phase,r=radius*i/115;const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r*.64;i?g.lineTo(px,py):g.moveTo(px,py);}
      g.strokeStyle=color;g.lineWidth=width;g.stroke();
    }
    function draw(now){
      const effect=root.dataset.oceanEffect,night=root.classList.contains('night'),time=reducedMotion?0:now/1000;
      for(const glyph of glyphs){
        const{ctx:g,m,t,value,index}=glyph,word=value.textContent||'00',key=effect+word;
        if(key!==glyph.last){m.clearRect(0,0,W,H);m.fillStyle='#fff';letters(m,word,effect);glyph.last=key;}
        g.clearRect(0,0,W,H);t.clearRect(0,0,W,H);
        const phase=time*.65+index*.8;
        if(effect==='vortex'){
          // Currents follow the curved numerals, with a small whirlpool behind each pair.
          spiral(g,65,48,phase,52,night?'#c7eee333':'#e3fff344',1.2);
          t.fillStyle=night?'#b1eadc':'#397f7b';t.fillRect(0,0,W,H);
          for(let j=0;j<4;j++)spiral(t,31+(j%2)*64,47+Math.floor(j/2)*6,phase+j*1.8,48,j%2?'#8fd5c6':'#edfff0',j%2?2.2:3.8);
          t.globalCompositeOperation='destination-in';t.drawImage(glyph.mask,0,0);t.globalCompositeOperation='source-over';
          g.save();g.translate(0,reducedMotion?0:Math.sin(phase)*1.1);g.strokeStyle=night?'#d6fff0':'#d9ffec';g.lineWidth=2.1;letters(g,word,effect,'strokeText');g.drawImage(glyph.texture,0,0);g.restore();
          for(let i=0;i<3;i++){const a=phase+i*2.1,x=64+Math.cos(a)*51,y=47+Math.sin(a)*29;g.fillStyle=night?'#b7e7d7':'#d9f8e9';g.fillRect(Math.round(x),Math.round(y),2,2);}
        }else{
          // A white foam cap and translucent turquoise water move inside each number.
          t.fillStyle=night?'#e7fff1':'#f3fff1';t.fillRect(0,0,W,H);
          t.beginPath();t.moveTo(0,H);
          for(let x=0;x<=W;x+=2)t.lineTo(x,46+Math.sin(x/14-time*2.2+index*.6)*5);
          t.lineTo(W,H);t.closePath();t.fillStyle=night?'#8dd1c3':'#8dcfbe';t.fill();
          t.beginPath();for(let x=0;x<=W;x+=2){const y=46+Math.sin(x/14-time*2.2+index*.6)*5;x?t.lineTo(x,y):t.moveTo(x,y);}t.strokeStyle='#ffffff';t.lineWidth=3;t.stroke();
          for(let i=0;i<17;i++){const x=(i*19+index*7)%W,y=30+(i*13)%42;t.fillStyle=i%3?'#f4fff3':'#d4f5e8';t.beginPath();t.arc(x,y,1.1+(i%2)*.8,0,Math.PI*2);t.fill();}
          t.globalCompositeOperation='destination-in';t.drawImage(glyph.mask,0,0);t.globalCompositeOperation='source-over';
          g.save();g.translate(0,reducedMotion?0:Math.sin(time*1.8+index*.65)*2);g.strokeStyle=night?'#508f8c':'#4b9c96';g.lineWidth=2.2;letters(g,word,effect,'strokeText');g.drawImage(glyph.texture,0,0);g.restore();
          for(let i=0;i<4;i++){const rise=reducedMotion?i*4:((time*9+i*8)%27),x=25+i*23+Math.sin(time+i)*2,y=28-rise;g.fillStyle=night?'#d4f6e4':'#f0fff0';g.beginPath();g.arc(x,y,1.5-i%2*.4,0,Math.PI*2);g.fill();}
        }
      }
    }
    return{draw};
  }
  global.OceanCountdown={create};
})(window);
