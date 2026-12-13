(() => {
  const studio = document.querySelector('.studio');
  if (!studio) return;
  const group = studio.querySelector('.exhibits');
  const items = [...group.querySelectorAll('.exhibit')];
  const stacked = matchMedia('(max-width:800px),(max-aspect-ratio:4/5)');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const clamp = n => Math.max(0,Math.min(1,n));
  const ease = n => n*n*(3-2*n);

  // A sheet is projected as a row of narrow textured strips. Its outer edge
  // leads the turn, and the reverse artwork becomes visible past the fold.
  const book = studio.querySelector('.studio-print');
  const pages = [...book.querySelectorAll('.leaves img')];
  const canvas = book.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const spine = canvas.width/2, sheet = 532, height = 752;
  let lastTurn = -1, ready = false;

  function surface(side,turn=0) {
    const points = [];
    let x=0,z=0;
    const count = 210, length = sheet/count;
    for (let i=0;i<=count;i++){
      const u=i/count;
      const angle = (turn*Math.PI) + Math.cos(turn*Math.PI)*(.024+.23*Math.cos(4.2*u))
        + Math.sin(turn*Math.PI)*(.93*(u-.44));
      const zoom = 1+z/3020;
      points.push({x:spine+side*x*zoom, y:495-zoom*height/2-z*.155,h:height*zoom,angle});
      x+=length*Math.cos(angle); z+=length*Math.sin(angle);
    }
    return points;
  }
  const left = surface(-1), right = surface(1);
  function edge(points) {
    const last=points.at(-1);
    for (let j=15;j>0;j-=1){
      ctx.beginPath();
      for (const p of points) ctx.lineTo(p.x,p.y+p.h+j);
      ctx.lineTo(last.x+Math.sign(last.x-spine)*3,last.y+j);
      ctx.lineTo(spine,points[0].y+j);
      ctx.closePath();
      ctx.fillStyle = j>12?'#29344c':j%3?'#868993':'#d7dbe2';
      ctx.fill();
    }
  }
  function page(points,front,back,leftSide=false) {
    const count=points.length-1;
    for(let i=0;i<count;i++){
      const a=points[i],b=points[i+1], u=i/count;
      const reverse=b.x<a.x;
      const image=reverse?back:front;
      const w=image.naturalWidth/count;
      const start=Math.round(a.x),end=Math.round(b.x);
      if (end===start) continue;
      const offset=(start-a.x)/(b.x-a.x);
      const span=(end-start)/(b.x-a.x);
      const sx=(reverse?count-i-offset-span:i+offset)*w;
      const dx=Math.min(start,end),dw=Math.abs(end-start);
      const y=(a.y+b.y)/2,h=(a.h+b.h)/2;
      ctx.drawImage(image,sx,0,w*span,image.naturalHeight,dx,y,dw,h);
      const depth=.38*Math.exp(-u*24)+.08*Math.exp(-u*6);
      const shade=depth+.25*Math.sin(a.angle)+(leftSide ? .032 : 0)-.045;
      ctx.fillStyle=shade>0?'rgba(4,11,33,'+shade+')':'rgba(255,255,255,'+(-shade)+')';
      ctx.fillRect(dx,y,dw,h);
    }
  }
  function draw(turn) {
    if (!ready || turn===lastTurn) return;
    lastTurn=turn;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    edge(left);edge(right);
    page(left,pages[0],pages[0],true);
    page(right,pages[3],pages[3]);
    const fold=surface(1,turn);
    const d=fold.at(-1).x-spine;
    const shadow=ctx.createLinearGradient(spine,0,spine+(d>=0?1:-1)*(Math.abs(d)+90),0);
    shadow.addColorStop(0,'#03091d77');shadow.addColorStop(1,'#03091d00');
    ctx.fillStyle=shadow;
    ctx.fillRect(spine,119,d+(d>=0?1:-1)*70,height);
    page(fold,pages[1],pages[2],turn>.5);
  }
  Promise.all(pages.map(p=>p.decode())).then(()=>{
    ready=true;draw(ease(turn));book.classList.add('is-ready');
  }).catch(()=>book.classList.remove('is-ready'));

  const state=items.map(()=>({open:0,x:0,y:0,tx:0,ty:0,goal:0}));
  let turn=0, spread=0;
  let frame=0, previous=0, active=-1;
  function schedule(){
    if (!frame) frame=requestAnimationFrame(update);
  }
  function update(now) {
    frame=0;
    const dt=Math.min(48,now-previous);previous=now;
    let more=false;
    function move(a,b,rate){
      if(reduced.matches || Math.abs(a-b)<.001)return b;
      more=true;
      return a+(b-a)*(1-Math.exp(-rate*dt/1000));
    }
    for(const s of state) {
      s.open=move(s.open,s.goal,7);
      s.x=move(s.x,s.tx,10);s.y=move(s.y,s.ty,10);
    }
    spread=move(spread,state[2].open,11);
    items[2].style.setProperty('--spread',spread);
    const delta=state[1].goal-turn;
    const maxStep=dt/680;
    if (reduced.matches || Math.abs(delta)<=maxStep) turn=state[1].goal;
    else { turn+=Math.sign(delta)*maxStep; more=true; }
    const total=state.reduce((sum,s)=>sum+s.open,0);
    items.forEach((item,i)=>{
      const s=state[i], dim=stacked.matches?0:total-s.open;
      item.style.width=stacked.matches?'':((4+2*s.open-dim)*100/12)+'%';
      item.style.setProperty('--open',s.open);
      item.style.setProperty('--dim',dim);
      item.style.setProperty('--x',s.x);
      item.style.setProperty('--y',s.y);
      item.classList.toggle('is-lit',s.goal>.5);
    });
    draw(ease(turn));
    if (more) schedule();
  }
  function select(index){
    active=index;
    state.forEach((s,i)=>{
      s.goal=Number(index===i);
      s.tx=s.ty=0;
    });
    schedule();
  }
  group.addEventListener('pointermove',event=>{
    if(stacked.matches || event.pointerType==='touch')return;
    const target=event.target.closest('.exhibit');
    if(!target)return;
    const i=items.indexOf(target);
    if(i!==active)select(i);
    if(reduced.matches)return;
    const rect=target.getBoundingClientRect();
    state[i].tx=clamp((event.clientX-rect.left)/rect.width)*2-1;
    state[i].ty=clamp((event.clientY-rect.top)/rect.height)*2-1;
    schedule();
  });
  group.addEventListener('pointerleave',()=>{if(!stacked.matches)select(-1)});
  group.addEventListener('focusin',event=>{
    if(!stacked.matches && event.target.matches(':focus-visible'))select(items.indexOf(event.target));
  });
  group.addEventListener('focusout',()=>{if(!stacked.matches)select(-1)});
  function scroll(){
    if(!stacked.matches)return;
    const mid=innerHeight*.48;
    items.forEach((item,i)=>{
      const rect=item.getBoundingClientRect();
      state[i].goal=reduced.matches?0:ease(clamp((mid-rect.top+rect.height*.36)/(rect.height*.72)));
    });
    schedule();
  }
  function resize(){
    select(-1);scroll();
  }
  window.addEventListener('scroll',scroll,{passive:true});
  window.addEventListener('resize',resize);
  reduced.addEventListener('change',resize);
  resize();
})();
