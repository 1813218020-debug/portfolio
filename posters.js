(() => {
  const gallery=document.querySelector('.gallery');
  const $=s=>gallery.querySelector(s);
  const track=$('.papers'), papers=[...track.querySelectorAll('button')];
  const dialog=document.querySelector('.full'), large=dialog.querySelector('img');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const themes=papers.map(b=>b.dataset.tone);
  const colors={blue:'95,165,255',amber:'243,169,91',green:'165,219,150',aqua:'111,226,235',
    red:'248,114,97',rose:'255,152,194',violet:'188,144,252'};
  const hues=themes.map(tone=>colors[tone]);
  const sheet=$('.contact-sheet'), mode=$('.mode');
  const portrait=matchMedia('(max-aspect-ratio:1/1)');
  const N=papers.length, wrap=i=>(i%N+N)%N;
  const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(n,b));
  const smooth=x=>clamp(x)**2*(3-2*clamp(x));
  const mix=(a,b,t)=>a+(b-a)*t;
  const pad=n=>String(n).padStart(2,'0');
  const images=papers.map(b=>b.querySelector('img'));
  const dpr=()=>Math.min(devicePixelRatio||1,2);
  let pos=0,goal=0,current=-1,velocity=0,drag=null,ignoreClick=false;
  let tiltX=0,tiltY=0,aimX=0,aimY=0,step=0;
  let raf=0,last=0,progress=0,target=0,entered=false;
  const ribbon=$('.ribbon'), overlay=document.querySelector('.transfer');
  const drum=document.querySelector('.rhythm'), lcd=drum.querySelector('.display canvas');
  const lamps=[...drum.querySelectorAll('.leds i')];
  const spoke=$('.spoken');
  $('.index span').textContent=pad(N);
  const thumbs=images.map((image,i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.setAttribute('aria-label','选看'+image.alt);
    button.style.setProperty('--order',i);
    button.append(image.cloneNode());
    button.onclick=()=>toggleSheet(false,i);
    sheet.append(button);
    return button;
  });
  function toggleSheet(open,index=current){
    if(drag)return;
    sheet.hidden=!open;
    gallery.classList.toggle('overview',open);
    gallery.scrollIntoView({block:'center',behavior:'instant'});
    mode.setAttribute('aria-expanded',String(open));
    mode.textContent=open?'返回展厅':'全部作品';
    goal=pos=index;velocity=aimX=aimY=tiltX=tiltY=0;
    ignoreClick=false;
    if(open){
      thumbs.forEach((b,i)=>b.setAttribute('aria-current',String(i===index)));
      thumbs[index].focus({preventScroll:true});
    }else{
      size();render();
      papers[index].focus({preventScroll:true});
    }
  }
  mode.onclick=()=>toggleSheet(sheet.hidden);
  function fitCanvas(canvas,w,h,ratio=dpr()){
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    const c=canvas.getContext('2d');
    c.setTransform(width/w,0,0,height/h,0,0);
    c.clearRect(0,0,w,h);
    return c;
  }

  // Thin trails behind the prints echo the form of the original synth signal.
  function trace(index){
    const w=gallery.clientWidth,h=gallery.clientHeight,c=fitCanvas(ribbon,w,h);
    const fade=c.createLinearGradient(0,0,w,0);
    for(const [x,a] of [[0,0],[.23,.42],[.36,.94],[.64,.94],[.77,.42],[1,0]])
      fade.addColorStop(x,'rgba('+hues[index]+','+a+')');
    c.strokeStyle=fade;
    for(let j=0;j<34;j++){
      const q=j/33;
      c.globalAlpha=.1+.27*(1-q)**3;
      c.lineWidth=j===0?1.45:.72;
      c.beginPath();
      for(let x=0;x<=w;x+=2){
        const t=x/w;
        const y=.52+(.055+q*.089)*Math.sin(t*12-q*2+index*.45)+
          .063*Math.cos(22*t+q*2.6)+.042*Math.sin(30*t+q*1.8);
        c.lineTo(x,y*h);
      }
      c.stroke();
    }
    c.globalAlpha=1;
  }

  function announce(n){
    current=n;
    gallery.dataset.ink=themes[n];
    $('.index b').textContent=pad(n+1);
    spoke.textContent='第 '+(n+1)+' 张，共 '+N+' 张。'+images[n].alt;
    papers.forEach((b,i)=>{
      b.setAttribute('aria-current',i===n?'true':'false');
      b.tabIndex=i===n?0:-1;
      b.setAttribute('aria-label',(i===n?'查看大图，':'切换到')+images[i].alt);
    });
    trace(n);
  }

  // Project vertical slices of a flexible sheet. Only moving prints use
  // canvas; at rest the browser renders the untouched, full-resolution image.
  function bend(i,amount){
    const img=images[i], paper=papers[i], canvas=paper.querySelector('canvas');
    const active=img.naturalWidth>0 && Math.abs(amount)>.026;
    paper.classList.toggle('curl',active);
    if(!active)return;
    const w=paper.offsetWidth,h=paper.offsetHeight;
    if(!w||!h)return;
    const c=fitCanvas(canvas,w*1.08,h*1.24,Math.min(1.5,dpr()));
    const pieces=Math.ceil(w/2), len=w/pieces;
    const k=amount*.74;
    // Integrate the tangent to preserve paper length as the leading edge lifts.
    let x=.04*w+.5*w*(1-Math.sin(k)/k);
    for(let s=0;s<pieces;s++){
      const u=(s+.5)/pieces,angle=k*(2*u-1);
      const depth=(Math.cos(angle)-Math.cos(k))/(2*k);
      const height=h*(1+depth*.43);
      const top=(h*1.24-height)/2+h*.03*amount*Math.sin(u*Math.PI*2);
      const dw=len*Math.cos(angle), sw=img.naturalWidth/pieces;
      c.drawImage(img,s*sw,0,sw,img.naturalHeight,x,top,dw+.6,height);
      const light=Math.sin(angle)*.24;
      c.fillStyle=light>0?'rgba(255,252,225,'+light+')':'rgba(0,5,22,'+(-light)+')';
      c.fillRect(x,top,dw+.14,height);
      x+=dw;
    }
  }

  function render(){
    if(!sheet.hidden)return;
    const n=wrap(Math.round(pos));
    if(n!==current)announce(n);
    const reveal=entered?1:smooth((progress-.55)/.42);
    const lean=clamp(velocity*.17+(drag?.amount||0)*.62,-1,1);
    papers.forEach((b,i)=>{
      const offset=wrap(i-pos+N/2)-N/2, dist=Math.abs(offset),side=Math.min(dist,1);
      const mobile=portrait.matches;
      const limit=mobile?1.5:2.65;
      b.hidden=dist>=limit;
      if(b.hidden)return;
      const outer=clamp(dist-1), front=1-smooth(side);
      const scale=mobile?1-.175*side:1-.265*side-.145*outer;
      const tilt=mobile?offset*29:Math.sign(offset)*(side*23+(dist-side)*17);
      const angle=-tilt+tiltX*front*5;
      const travel=mobile?offset:Math.sign(offset)*(side+.755*(dist-side));
      const x=travel*step*(1+.23*(1-reveal));
      const alpha=1-smooth((dist-limit+.35)/.35);
      b.style.transform='translate(-50%,-50%) translateX('+x+'px) perspective('+b.offsetWidth*3.1+'px) rotateY('+angle+'deg) rotateX('+(-tiltY*front*4)+'deg) scale('+scale+')';
      b.style.zIndex=String(Math.round((3-dist)*100));
      b.style.opacity=alpha*(i===0?+(progress>=1||entered):reveal);
      b.style.filter='brightness('+(1-.21*side-.25*outer)+')';
      b.style.setProperty('--shine',(50+tiltX*50)+'%');
      b.style.setProperty('--shadow',1-Math.abs(lean)*.65);
      b.style.setProperty('--gloss',Math.hypot(tiltX,tiltY)*front*.42+.16*side);
      bend(i,lean*(1-side*.7));
    });
    gallery.inert=progress<.96&&!entered;
    for(const el of gallery.querySelectorAll('.mast,.index,.skip,.mode'))el.style.opacity=reveal;
    if(!entered)transfer();
  }

  // The sixteen LCD steps become print columns along the yellow waveform
  // on the first poster. The two endpoints use live viewport coordinates.
  const beatLine=[.600,.636,.654,.658,.643,.654,.681,.723,.709,.716,.722,.729,.741,.729,.737,.735];
  const flightStart=[.78,.13,.42,.12,.35,.10,.55,.87,.32,.48,.33,.11,.66,.11,1,.13];
  function transfer(){
    if(progress<=0||progress>=1){overlay.hidden=true;return}
    const t=progress,src=lcd.getBoundingClientRect(),dst=papers[0].getBoundingClientRect();
    const c=fitCanvas(overlay,innerWidth,innerHeight);
    overlay.hidden=false;
    const img=images[0], split=smooth((t-.08)/.48), dx=dst.width/16;
    const color=smooth((t-.20)/.30);
    c.fillStyle='rgb('+mix(135,255,color)+','+mix(248,224,color)+','+mix(214,18,color)+')';
    for(let i=0;i<16;i++){
      const u=(i+.5)/16;
      const volume=lamps[i]?.classList.contains('used')?Math.max(.34,flightStart[i]):.12;
      const beginX=src.left+src.width*(.085+u*.84);
      const beginY=src.top+src.height*(.93-.27*u);
      const q=smooth(t/.56);
      const bow=Math.sin(q*Math.PI);
      const x=mix(beginX,dst.left+dst.width*u,q)+bow*dst.width*.52;
      const lift=(1-smooth((t-.54)/.39))*dst.height*.40;
      const y=mix(beginY,dst.top+dst.height*beatLine[i]-lift,q)
        -bow*dst.height*(.12+.095*u);
      const amp=mix(src.height*.20,dst.height*.052,split)+bow*dst.height*.15;
      const w=mix(src.width*.037,dx*.75,split);
      const h=amp*volume+2;
      if(t<.58){
        c.save();
        c.lineWidth=Math.max(1,w*.10);
        const trail=c.createLinearGradient(x,y-h,x,y-h-amp*1.7);
        trail.addColorStop(0,'rgba(255,246,164,.54)');
        trail.addColorStop(1,'rgba(145,255,238,0)');
        c.strokeStyle=trail;
        c.globalAlpha=bow;
        c.beginPath();c.moveTo(x,y-h);
        c.bezierCurveTo(x+w,y-h-amp*.64,x+bow*amp*.9,y-h-amp,x+bow*amp*.44,y-h-amp*1.7);
        c.stroke();c.restore();
      }
      const printed=smooth((t-.45-.11*Math.abs(2*u-1))/.44);
      if(printed>0 && img.naturalWidth){
        const sy=img.naturalHeight*beatLine[i]*(1-printed);
        c.drawImage(img,i*img.naturalWidth/16,sy,img.naturalWidth/16,img.naturalHeight*printed,
          x-dx*.5,y-dst.height*printed*beatLine[i],dx+.55,dst.height*printed);
      }
      c.globalAlpha=smooth(t/.09)*(1-smooth((t-.51)/.24));
      c.fillRect(x-w/2,y-h,w,h);
      c.globalAlpha=1;
    }
  }
  function animate(now){
    raf=0;
    const dt=clamp((now-last)/1000,.001,.033);last=now;
    if(!drag){
      // Damped spring, integrated in small steps for variable refresh rates.
      for(let j=0;j<4;j++){
        velocity+=((goal-pos)*255-24*velocity)*dt/4;
        pos+=velocity*dt/4;
      }
      if(Math.abs(goal-pos)<.0006&&Math.abs(velocity)<.012){pos=goal;velocity=0}
    }
    const follow=(a,b)=>Math.abs(a-b)<.002?b:mix(a,b,1-Math.exp(-dt*12));
    tiltX=follow(tiltX,aimX);tiltY=follow(tiltY,aimY);
    progress+=clamp(target-progress,-dt*2.5,dt*1.44);
    if(reduced.matches){pos=goal;progress=target=1;tiltX=tiltY=velocity=0}
    if(progress>=1){entered=true;overlay.hidden=true}
    render();
    if((!drag&&goal!==pos)||progress!==target||tiltX!==aimX||tiltY!==aimY)wake();
  }
  function wake(){if(!raf)raf=requestAnimationFrame(animate)}
  function measure(){
    if(entered)return;
    const start=Math.min(innerHeight,drum.offsetHeight)*.98;
    const end=Math.max(innerHeight*.14,innerHeight-gallery.offsetHeight+12);
    target=end>=start?1:clamp((start-gallery.getBoundingClientRect().top)/Math.max(1,start-end));
    if(target!==progress)wake();
  }
  function size(){
    const w=gallery.clientWidth;
    step=portrait.matches?w*.5+gallery.clientHeight*.115:w*.287;
    trace(Math.max(0,current));measure();wake();
  }
  function change(dir,focus=false){
    aimX=aimY=0;goal+=dir;
    if(focus)papers[wrap(goal)].focus({preventScroll:true});
    wake();
  }
  $('.prev').onclick=()=>change(-1);
  $('.next').onclick=()=>change(1);
  function zoom(){
    large.src=images[current].src;large.alt=images[current].alt;
    dialog.showModal();
    aimX=aimY=0;wake();
  }
  dialog.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>papers[current].focus({preventScroll:true}));
  gallery.addEventListener('keydown',e=>{
    if(!sheet.hidden){
      if(e.key==='Escape')toggleSheet(false);
      const i=thumbs.indexOf(e.target), columns=portrait.matches?3:6;
      const diff={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[e.key];
      if(i>=0&&diff){e.preventDefault();thumbs[wrap(i+diff)].focus({preventScroll:true})}
      return;
    }
    if(!['ArrowLeft','ArrowRight'].includes(e.key)||e.altKey||e.ctrlKey||e.metaKey)return;
    e.preventDefault();change(e.key==='ArrowRight'?1:-1,true);
  });
  papers.forEach((b,i)=>b.addEventListener('click',e=>{
    if(ignoreClick&&e.detail)return;
    if(i===current){goal=Math.round(pos);zoom()}
    else {goal=Math.round(pos);change(wrap(i-current+N/2)-N/2)}
  }));
  track.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary||drag)return;
    ignoreClick=false;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,origin:pos,last:e.clientX,t:e.timeStamp,speed:0,amount:0};
  });
  track.addEventListener('pointermove',e=>{
    if(!drag){
      if(e.pointerType!=='mouse'||reduced.matches)return;
      const r=papers[current].getBoundingClientRect();
      aimX=clamp((e.clientX-r.left)/r.width*2-1,-1,1);
      aimY=clamp((e.clientY-r.top)/r.height*2-1,-1,1);
      if(Math.abs(aimX)>=1||Math.abs(aimY)>=1)aimX=aimY=0;
      wake();return;
    }
    if(e.pointerId!==drag.id)return;
    const x=e.clientX-drag.x,y=e.clientY-drag.y;
    if(!ignoreClick){
      if(Math.abs(x)<7 || Math.abs(x)<Math.abs(y))return;
      track.setPointerCapture(e.pointerId);track.classList.add('dragging');
      ignoreClick=true;aimX=aimY=0;
    }
    const span=Math.min(step,track.clientWidth*.62);
    drag.speed=(drag.last-e.clientX)/Math.max(8,e.timeStamp-drag.t)*1000/span;
    drag.t=e.timeStamp;drag.last=e.clientX;
    drag.amount=clamp(-x/span,-1,1);
    pos=drag.origin+drag.amount;velocity=0;
    wake();
  });
  function release(e){
    if(!drag||drag.id!==e.pointerId)return;
    if(ignoreClick){
      const flick=e.timeStamp-drag.t<95?clamp(drag.speed,-4,4):0;
      const move=drag.amount+flick*.13;
      goal=Math.round(drag.origin)+(e.type!=='pointercancel'&&Math.abs(move)>.21?Math.sign(move):0);
      velocity=flick;
    }
    drag=null;track.classList.remove('dragging');wake();
  }
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',release);
  track.addEventListener('pointerleave',()=>{aimX=aimY=0;wake()});
  addEventListener('scroll',measure,{passive:true});
  addEventListener('resize',size);
  reduced.addEventListener('change',()=>{aimX=aimY=0;wake()});
  new ResizeObserver(size).observe(gallery);
  announce(0);size();
})();
