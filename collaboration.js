(() => {
  const page=document.querySelector('.rhythm');
  const $=s=>page.querySelector(s);
  const unit=$('.unit'), dial=$('.knob'), play=$('#play'), rec=$('#rec'), clear=$('#clear');
  const screen=$('.display canvas').getContext('2d');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const compact=matchMedia('(max-width:740px), (pointer:coarse)');
  const kit=createKit();
  const letters='QWERASDF', names=['KICK','SNARE','HAT','CLAP','TOM','PLUCK','BELL','CHORD'];
  const labels=['底鼓','军鼓','踩镲','拍手','嗵鼓','拨弦','铃音','和弦'];
  const pads=[], leds=[], flashes=[];
  const initialHint=$('.feedback').textContent;
  const hint=text=>{$('.feedback').textContent=text};
  const clamp=x=>Math.min(1,Math.max(0,x));

  // Build the curved edges out of stacked cross-sections at real Z offsets.
  for(let z=3;z<97;z+=3){
    const layer=document.createElement('i');
    layer.style.transform='translateZ('+z+'px)';
    if(z<9 || z===36)layer.style.background='#464758';
    $('.base').append(layer);
  }
  for(let z=2;z<42;z+=2){
    const ring=document.createElement('b');
    ring.style.transform='translateZ('+z+'px)';
    dial.prepend(ring);
  }
  const noise=$('.texture').getContext('2d'), grain=noise.createImageData(760,570);
  for(let i=0;i<grain.data.length;i+=4){
    grain.data[i]=grain.data[i+1]=grain.data[i+2]=Math.random()*255;
    grain.data[i+3]=255;
  }
  noise.putImageData(grain,0,0);
  const ticks=$('.dial canvas').getContext('2d');
  ticks.translate(198,198);
  for(let i=-24;i<=24;i++){
    ticks.save();ticks.rotate(i*Math.PI/32);
    ticks.fillStyle=i===0?'#de5916':'#212633';
    ticks.fillRect(-2,-182,i%4?3:5,i%4?9:19);ticks.restore();
  }
  function legend(canvas,i){
    const c=canvas.getContext('2d');c.scale(2,2);
    c.fillStyle='#202530';c.font='bold 19px Arial';c.fillText(letters[i],14,26);
    c.textAlign='right';c.font='bold 12px Menlo, monospace';c.fillText('0'+(i+1),128,24);
    c.textAlign='left';c.font='bold 15px Arial';c.fillText(names[i],14,91);
    c.strokeStyle='#212836';c.lineWidth=3.2;c.lineJoin='round';c.beginPath();
    for(let x=0;x<=111;x++){
      const t=x/111;
      const phase=2*Math.PI*t;
      let y;
      switch(i){
      case 0:y=Math.sin(phase*2.4)*Math.exp(-t*2);break;
      case 1:y=(Math.random()*2-1)*(1-t);break;
      case 2:y=(x%8===0?1:-.24)*Math.exp(-t*2);break;
      case 3:y=Math.sin(phase*14)*Math.pow(1-t*3%1,2);break;
      case 4:y=Math.sin(phase*(6-3*t))*(1-t);break;
      case 5:y=1-2*Math.abs(t*4%1*2-1);break;
      case 6:y=Math.sin(phase*3);break;
      case 7:y=Math.sin(phase*2)*.52+Math.cos(phase*5)*.4;break;
      }
      c.lineTo(15+x,52-15*y);
    }
    c.stroke();
  }
  // Use the same attack for the transport and the pads. Keyboard and
  // assistive clicks have no preceding pointer press.
  const actions=new Map();
  function onPress(button,action){
    actions.set(button,action);
    button.addEventListener('pointerdown',e=>{if(e.button===0)action()});
    button.addEventListener('click',e=>{if(e.detail===0)action()});
  }
  // WebKit may hit the camera plane instead of the projected controls.
  // Recover that press in viewport coordinates, never replay a native hit.
  page.addEventListener('pointerdown',e=>{
    if(!ready || e.button!==0 || e.target.closest('button,.knob'))return;
    for(const [button,action] of actions){
      const r=button.getBoundingClientRect();
      if(e.clientX>=r.left && e.clientX<=r.right && e.clientY>=r.top && e.clientY<=r.bottom){
        action();
        return;
      }
    }
  });
  for(let i=0;i<8;i++){
    const key=document.createElement('button'),cap=document.createElement('span'),canvas=document.createElement('canvas');
    key.type='button';key.setAttribute('aria-label',labels[i]+' '+letters[i]);
    key.setAttribute('aria-keyshortcuts',letters[i].toLowerCase());
    cap.className='keycap';canvas.width=288;canvas.height=214;
    legend(canvas,i);cap.append(canvas);key.append(cap);$('.keys').append(key);pads.push(key);
    onPress(key,()=>strike(i));
  }
  for(let i=0;i<16;i++){
    const lamp=document.createElement('i');$('.leds').append(lamp);leds.push(lamp);
  }
  let bpm=118, step=-1, running=false, recording=false, lastNote=-1;
  let pattern=[1|4,0,4,0,2,0,4,32,1,4,1,0,2|4,0,4|64,0], previous=null;
  const duration=()=>15/bpm;
  function lcd(){
    const c=screen;c.clearRect(0,0,540,226);c.fillStyle='#091e24';c.fillRect(0,0,540,226);
    c.fillStyle='#97ffe0';c.font='bold 108px Menlo,monospace';c.fillText(bpm,21,117);
    c.font='bold 27px Menlo,monospace';c.fillText('BPM',226,114);
    c.fillStyle=recording?'#ff955e':'#97ffe0';
    c.font='bold 31px Menlo,monospace';
    c.fillText(recording?'REC':running?'PLAY':'LIVE',345,59);
    c.font='26px Menlo,monospace';
    c.fillText(lastNote<0?'4/4':names[lastNote],345,111);
    for(let i=0;i<16;i++){
      const h=i===step?50:pattern[i]?18+Math.log2(pattern[i]+1)*4:8;
      c.fillStyle=i===step?'#ff9752':pattern[i]?'#82fbd1':'#2e5c56';
      c.fillRect(24+31*i,194-h,23,h);
      leds[i].classList.toggle('used',!!pattern[i]);leds[i].classList.toggle('now',i===step);
    }
    c.fillStyle='#081c2733';for(let y=0;y<226;y+=4)c.fillRect(0,y,540,1);
  }
  function tempo(v){
    bpm=Math.min(180,Math.max(60,Math.round(v)));
    dial.setAttribute('aria-valuenow',bpm);
    dial.style.setProperty('--angle',(bpm-120)*2.25+'deg');lcd();
  }
  let drag;
  dial.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    drag={x:e.clientX,y:e.clientY,start:bpm,id:e.pointerId};
    dial.setPointerCapture(e.pointerId);
  });
  dial.addEventListener('pointermove',e=>{
    if(drag?.id===e.pointerId) tempo(drag.start+(e.clientX-drag.x+drag.y-e.clientY)*.65);
  });
  dial.addEventListener('lostpointercapture',()=>{drag=null});
  dial.addEventListener('keydown',e=>{
    const offset={ArrowUp:1,ArrowRight:1,ArrowLeft:-1,ArrowDown:-1,Home:60-bpm,End:180-bpm}[e.key];
    if(offset!==undefined){e.preventDefault();tempo(bpm+offset)}
  });
  function flash(i){
    const pad=pads[i];pad.classList.add('hit');
    clearTimeout(flashes[i]);
    flashes[i]=setTimeout(()=>pad.classList.remove('hit'),124);
    lastNote=i;
  }
  function enableAudio(){
    if(kit.unlock())return true;
    hint('浏览器暂时无法发声，试试 Safari 或 Chrome');return false;
  }
  function strike(i){
    if(!enableAudio())return;
    kit.sound(i);flash(i);
    if(recording){
      const near=(nextIndex+Math.round((kit.now-nextTime)/duration())+16)%16;
      pattern[near]|=1<<i;previous=null;
      clear.textContent='清空';
      // A hit just ahead of an unscheduled beat was already heard live.
      if(near===nextIndex)liveNotes|=1<<i;
      hint('已录入'+labels[i]+' · 按「结束」听循环');
    }
    lcd();
  }
  function status(){
    play.setAttribute('aria-pressed',running);
    play.querySelector('span').textContent=running?'暂停':'播放';
    rec.setAttribute('aria-pressed',recording);
    rec.querySelector('span').textContent=recording?'结束':'录制';
    clear.textContent=previous?'恢复':'清空';
    hint(recording?'正在叠录 · 敲击鼓垫，按「结束」听循环':running?'循环播放中 · 敲击鼓垫一起演奏':previous?'已清空 · 可以直接录制或按「恢复」':initialHint);
    lcd();
  }
  // Schedule audio ahead on the audio clock. LEDs follow the audible event.
  let nextIndex=0,nextTime=0,timer=0,frame=0,liveNotes=0;
  const pending=[];
  function schedule(){
    if(nextTime<kit.now-.1)nextTime=kit.now;
    while(nextTime<kit.now+.045){
      const notes=pattern[nextIndex]&~liveNotes;
      liveNotes=0;
      for(let i=0;i<8;i++)if(notes&(1<<i))kit.sound(i,nextTime);
      pending.push({at:nextTime,index:nextIndex,notes});
      nextTime+=duration();nextIndex=(nextIndex+1)%16;
    }
  }
  function highlight(){
    while(pending.length && pending[0].at<=kit.now+.008){
      const p=pending.shift();step=p.index;
      for(let i=0;i<8;i++)if(p.notes&(1<<i))flash(i);
      lcd();
    }
    if(running)frame=requestAnimationFrame(highlight);
  }
  function stop(){
    running=recording=false;clearInterval(timer);cancelAnimationFrame(frame);
    nextIndex=(step+1)%16;pending.length=0;liveNotes=0;status();
  }
  function start(arm=false){
    if(!enableAudio())return;
    recording=arm;
    running=true;nextTime=kit.now+.025;schedule();
    timer=setInterval(schedule,20);highlight();status();
  }
  onPress(play,()=>running?stop():start());
  onPress(rec,()=>{
    if(!running){start(true);return}
    recording=!recording;
    status();
  });
  onPress(clear,()=>{
    stop();step=-1;nextIndex=0;lastNote=-1;
    if(previous){pattern=previous;previous=null}
    else {previous=pattern;pattern=Array(16).fill(0)}
    status();
  });
  document.addEventListener('keydown',e=>{
    if(!ready||e.repeat||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
    const r=page.getBoundingClientRect();
    if(Math.min(r.bottom,innerHeight)-Math.max(r.top,0)<Math.min(r.height,innerHeight)*.5)return;
    const index=letters.indexOf(e.key.toUpperCase());
    if(index!==-1)strike(index);
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)stop()});
  window.addEventListener('pagehide',stop);
  tempo(bpm);

  // Measure both ends of the trajectory in viewport coordinates, so a scroll
  // during the fall never disconnects the orange point from the first pad.
  const note=document.querySelector('.falling-note');
  const proof=document.querySelector('.proof');
  const source=proof.querySelector('.origin');
  let ready=false,started=false,flight=0;
  function pass(flag){
    if(proof.classList.contains('pass-note')===flag)return;
    proof.classList.toggle('pass-note',flag);
    proof.dispatchEvent(new Event('notechange'));
  }
  function assemble(instant=false){
    if(ready)return;
    ready=true;note.style.display='none';cancelAnimationFrame(flight);
    unit.classList.remove('assembling');unit.inert=false;
    if(instant)return;
    const move=(el,offset,delay,duration)=>{
      const end=getComputedStyle(el).transform;
      const finish=end==='none'?'translateZ(0px)':end;
      const from=offset+' '+finish;
      el.animate([{transform:from,opacity:0},{opacity:1,offset:.38},{transform:finish,opacity:1}],
        {duration,delay,easing:'cubic-bezier(.18,.72,.19,1)',fill:'backwards'});
    };
    move($('.base'),'translateZ(-89px)',0,480);
    move($('.rim'),'translateZ(-92px)',0,480);
    move($('.front'),'translateY(59px) rotateX(78deg)',20,535);
    move($('.panel'),'translateZ(-25px)',0,368);
    move($('.brandplate'),'translateZ(5px)',178,270);
    move($('.display'),'translateZ(109px)',233,500);
    move($('.transport'),'translateZ(90px)',315,530);
    move($('.dial'),'translateZ(183px) rotateZ(-43deg)',381,675);
    pads.forEach((pad,i)=>{
      if(i)move(pad,'translateZ('+(96+i*8)+'px)',60+66*i,490);
    });
    flash(0);lcd();
    $('.display canvas').animate([{opacity:.03},{opacity:1}],{duration:230,delay:693,fill:'backwards'});
    if(page.getBoundingClientRect().top>0) setTimeout(()=>pass(false),1000);
  }
  function drop(){
    started=true;
    if(reduced.matches||compact.matches||!unit.animate){assemble(true);return}
    pass(true);
    const begin=performance.now();
    note.style.display='block';
    const fall=now=>{
      if(ready)return;
      const t=clamp((now-begin)/690);
      const origin=source.getBoundingClientRect(),dest=pads[0].getBoundingClientRect();
      const sy=Math.max(-48,origin.top);
      const x=origin.left+(dest.left+dest.width/2-origin.left)*t;
      const y=sy+(dest.top+dest.height/2-sy)*t*t;
      const width=proof.clientWidth*.043*(1-.44*t);
      note.style.cssText='display:block;width:'+width+'px;height:'+width+'px;top:0;left:0;transform:translate3d('+(x-width/2)+'px,'+(y-width/2)+'px,0) scaleY('+(1+.37*t)+')';
      if(t<1)flight=requestAnimationFrame(fall);else assemble();
    };
    flight=requestAnimationFrame(fall);
  }
  function observe(){
    const r=page.getBoundingClientRect(),pad=pads[0].getBoundingClientRect();
    if(r.bottom<0||r.top>innerHeight){
      if(running)stop();
      if(!ready&&started){cancelAnimationFrame(flight);note.style.display='none';started=false}
      pass(false);return;
    }
    if(!started && pad.top+pad.height/2<innerHeight*.98)drop();
    if(ready&&r.top>innerHeight*.4)pass(false);
  }
  unit.inert=true;
  function fit(){
    $('.model').style.setProperty('--fit',$('.bench').clientWidth/1000);
    observe();
  }
  fit();
  new ResizeObserver(fit).observe($('.bench'));
  addEventListener('scroll',observe,{passive:true});
  reduced.addEventListener('change',()=>{if(reduced.matches){pass(false);assemble(true);started=true}});
})();
