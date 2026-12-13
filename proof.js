(() => {
  const page = document.querySelector('#ai-collaboration.proof');
  if (!page) return;
  const print = page.querySelector('.print');
  const canvas = page.querySelector('.lettering');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 700px)');
  const clamp = x => Math.max(0,Math.min(1,x));
  const ease = x => (x=clamp(x),x*x*(3-2*x));
  const step = (x,a,b) => ease((x-a)/(b-a));
  const tau = Math.PI*2;
  let seed = 5138;
  const random = () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0)/4294967296);
  // Silhouettes for 什 么 样 子. The display lettering uses a 100-unit em.
  const outlines = [
    'M22 1H43L31 27V99H11V52L1 60V32Q17 17 22 1Z M58 1H80V33H100V54H80V99H58V54H36V33H58Z',
    'M35 1H62L24 49H0Z M63 23H90L40 77L72 75L64 58H86L102 98H78L76 93L2 98V79Z',
    'M12 1H29V17H39V34H29V39L39 50V72L29 62V99H12V72L1 87V56L12 34H1V17H12Z M46 1H63L69 14H74L80 1H98L92 14H100V30H82V39H98V54H82V63H101V79H82V99H62V79H45V63H62V54H46V39H62V30H45V14H52Z',
    'M6 4H95V22L61 43V45H100V64H61V83Q61 99 46 99H20L15 80H36Q39 80 39 77V64H0V45H39V35L60 23H6Z'
  ].map(s=>new Path2D(s));
  const W = 1600, H = 900;
  const anchors = [[22,1,31,27,11,99,58,33,80,99],[35,1,63,23,40,77,102,98],[12,17,29,99,62,30,82,79,98,1],[6,4,95,22,61,43,39,64,46,99]];
  function grain() {
    const sheet=page.querySelector('.grain');
    const g=sheet.getContext('2d');
    sheet.width=Math.min(2304,Math.round(page.clientWidth*1.45));
    sheet.height=Math.round(sheet.width*page.clientHeight/page.clientWidth*.67);
    const map=g.createImageData(sheet.width,sheet.height);
    for(let i=0;i<map.data.length;i+=4) {
      map.data[i]=map.data[i+1]=map.data[i+2]=random()*255;
      map.data[i+3]=255;
    }
    g.putImageData(map,0,0);
  }
  function line(c,x,y,X,Y,col,w=1) {
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=col;c.lineWidth=w;c.stroke();
  }
  function guides(c) {
    c.save();
    const ink='#a6dcff70';
    for(const y of [369,501,631]) line(c,-40,y,1650,y,ink);
    for(let i=0;i<=4;i++) {
      const x=119+278*i;
      line(c,x+60,250,x-22,757,ink);
      for(const y of [369,631]) {
        const u=x+(631-y)*.162;
        line(c,u-9,y,u+9,y,'#d5efff',1.6);
        line(c,u,y-9,u,y+9,'#d5efff',1.6);
      }
    }
    c.translate(1350,421);
    c.strokeStyle='#b5e6ff63';c.lineWidth=1.25;
    for(const r of [208,258,268,480]){
      c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
    }
    for(let i=0;i<120;i++) {
      c.rotate(tau/120);
      line(c,258,0,i%5?264:277,0,i%5?'#cce8ff70':'#cce8ffac',1.2);
    }
    line(c,-350,0,300,0,ink);line(c,0,-330,0,369,ink);
    c.restore();
  }
  // Sample a variable-width paint stroke. Each bristle follows the normal
  // to the same curve, including at the turn of the question mark.
  function brush(points,count) {
    const samples=[];
    for(let i=0;i<=count;i++) {
      const u=i/count*(points.length-1), j=Math.floor(u), t=u-j;
      const point=points[j].map((v,k)=>{
        const a=points[Math.max(0,j-1)][k], b=points[Math.min(j+1,points.length-1)][k];
        const d=points[Math.min(j+2,points.length-1)][k];
        return v+.5*t*(b-a+t*(2*a-5*v+4*b-d+t*(3*(v-b)+d-a)));
      });
      samples.push(point);
    }
    const strand=(i,f,rough)=>{
      const [x,y,w]=samples[i], p=samples[Math.max(0,i-1)], q=samples[Math.min(count,i+1)];
      const a=Math.atan2(q[1]-p[1],q[0]-p[0]), r=f*w*.5+(random()-.5)*rough;
      return [x-r*Math.sin(a),y+r*Math.cos(a)];
    };
    const ink=new Path2D();
    for(let i=0;i<=count;i++) ink.lineTo(...strand(i,-.9,2.6));
    for(let i=count;i>=0;i--) ink.lineTo(...strand(i,.9,2.6));
    ink.closePath();
    const hairs=[];
    for(let i=0;i<96;i++){
      const f=(i%2?-1:1)*(.7+random()*.54), l=new Path2D();
      const a=Math.floor(random()*count*.32), b=Math.min(count,a+Math.floor(count*(.27+random()*.78)));
      for(let k=a;k<=b;k++)l.lineTo(...strand(k,f,1.5));
      hairs.push([l,random()*2.1+.45,random()*.68+.25]);
    }
    const reveal = (c,k)=>{
      const n=Math.round(count*k);
      c.beginPath();
      for(let i=0;i<=n;i++)c.lineTo(...strand(i,-1.6,0));
      for(let i=n;i>=0;i--)c.lineTo(...strand(i,1.6,0));
      c.closePath();c.clip();
    };
    return (c,colour,k=1)=>{
      if(k<=0) return;
      c.save();
      if(k<1) reveal(c,k);
      c.fillStyle=c.strokeStyle=colour;c.fill(ink);
      for(const [path,w,alpha] of hairs) {
        c.globalAlpha=alpha;c.lineWidth=w;c.stroke(path);
      }
      c.restore();
    };
  }
  const hook=brush([[1204,317,4],[1262,239,39],[1368,185,59],[1470,188,62],[1510,248,67],[1470,332,63],[1369,411,51],[1310,472,34],[1294,526,3]],210);
  function dot(c,k){
    if(!k)return;
    c.save();c.translate(1280,592);c.scale(k,k);c.rotate(.47);
    c.fillStyle=orange;
    c.beginPath();c.ellipse(0,0,32,41,0,0,tau);c.fill();
    c.lineWidth=2;c.strokeStyle=orange;
    c.beginPath();c.ellipse(1,1,35,44,0,.3,4.33);c.stroke();c.restore();
  }
  const flourish=brush([[380,695,2],[572,671,11],[915,664,18],[1200,675,12],[1389,703,1]],226);
  const orange='#ff862e';
  const strokes=[
    brush([[551,288,1],[567,264,11],[581,235,2]],42),
    brush([[577,303,2],[606,283,10],[629,266,1]],42),
    brush([[591,324,1],[624,319,9],[652,318,1]],42)
  ];
  function pigment(c,t=4) {
    hook(c,orange,step(t,.89,1.86));

    flourish(c,orange,step(t,1.87,2.55));
    c.save();
    if(narrow.matches)c.translate(167,-99);
    strokes.forEach((stroke,i)=>stroke(c,orange,step(t,.1+i*.14,.32+i*.14)));
    c.restore();
  }
  function glyph(c,i,weight,solid,depth,blueprint) {
    const path=outlines[i];
    c.save();
    const stretch=1-weight;
    c.translate(129+i*278+133,630);
    c.transform(1-stretch*.17,0,-.153-.13*stretch,1+.14*stretch,0,0);
    c.scale(2.59,-2.65);c.translate(-50,100);c.scale(1,-1);
    c.lineJoin='round';
    if(depth>0) {
      c.save();
      c.translate(-depth*3.4,depth*5.4);
      c.fillStyle='#041b73';c.strokeStyle='#041b73';c.lineWidth=1.2;c.fill(path);c.stroke(path);
      c.restore();
      for(let j=8;j>=1;j--){
        c.save();c.translate(-.36*j*depth,.56*j*depth);
        c.fillStyle=j===8?'#cbdcff':j===5?'#648eff':j>5?'#163cb3':'#8daeff';
        c.fill(path);c.restore();
      }
    }
    c.save();
    c.globalAlpha=solid;
    const paper=c.createLinearGradient(17,1,67,98);
    paper.addColorStop(0,'#fffdf5');paper.addColorStop(.55,'#fff7e7');paper.addColorStop(1,'#f3ebe1');
    c.fillStyle=paper;c.fill(path);
    c.restore();
    c.lineWidth=.85-.48*solid;c.strokeStyle='#fffbec';c.stroke(path);
    if(blueprint>0) {
      c.save();c.globalAlpha=blueprint;
      c.strokeStyle='#8bc9ff';c.lineWidth=.38;
      c.save();c.translate(-2.5,3.3);c.stroke(path);c.restore();
      c.save();c.clip(path);
      for(let a=-100;a<110;a+=3.8) line(c,a,110,a+111,-1,'#d7eaffb3',.28);
      c.restore();
      const dots=anchors[i];
      for(let j=0;j<dots.length;j+=2){
        c.fillStyle='#ffae56';c.fillRect(dots[j]-1.03,dots[j+1]-1.03,2.06,2.06);
        line(c,dots[j]-8,dots[j+1],dots[j]+8,dots[j+1],'#a1cbff',.25);
      }
      c.restore();
    }
    c.restore();
  }
  let plates, ratio, elapsed=0, prev=0, raf=0, inView=false, active=false;
  let px=-400,py=0, targetX=px,targetY=py,mix=0,hover=0;
  function plate(draw) {
    const surface=document.createElement('canvas');
    surface.width=canvas.width;surface.height=canvas.height;
    const g=surface.getContext('2d');
    g.scale(ratio,ratio);draw(g);
    return surface;
  }
  function resize(){
    if(!page.clientWidth)return;
    ratio=Math.min(1.6,Math.max(.65,canvas.clientWidth*devicePixelRatio/W));
    canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio);
    grain();
    plates={
      grid:plate(g=>{
        if(!narrow.matches) {g.beginPath();g.rect(0,82,W,736);g.clip();}
        guides(g);
      }),
      ink:plate(pigment),
      plan:plate(g=>{for(let i=0;i<4;i++)glyph(g,i,1,0,0,1)}),
      press:plate(g=>{for(let i=0;i<4;i++)glyph(g,i,1,1,1,0)})
    };
    paint(4);
    print.classList.add('printed');
    schedule();
  }
  function draw(image) {ctx.drawImage(image,0,0,W,H)}
  function paint(t) {
    if(page.classList.contains('pass-note')) t=4;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,W,H);
    draw(plates.grid);
    const rest=t>=2.55&&t<7.15;
    if(rest)draw(plates.press);
    else {
      for(let i=0;i<4;i++){
        const s=t-.156*i;
        const weight=step(s,.08,.95)*(1-step(s,7.9,8.92));
        const solid=step(s,.55,1.13)*(1-step(s,7.45,8.02));
        const depth=step(s,.79,1.52)*(1-step(s,7.15,7.73));
        glyph(ctx,i,weight,solid,depth,1-solid);
      }
    }
    if(mix>.002) {
      // A moving loupe exposes the exact same outlines under the raised ink.
      ctx.save();ctx.beginPath();ctx.arc(px,py,152*mix,0,tau);ctx.clip();
      ctx.fillStyle='#0a287b';ctx.fillRect(px-160,py-160,320,320);
      ctx.translate(px,py);ctx.scale(1.13,1.13);ctx.translate(-px,-py);
      draw(plates.grid);draw(plates.plan);
      ctx.restore();
      ctx.beginPath();ctx.arc(px,py,152*mix,0,tau);ctx.lineWidth=2;ctx.strokeStyle='#b0e4ff';ctx.stroke();
    }
    if(!page.classList.contains('pass-note')) dot(ctx,step(t,1.77,1.99)*(1-step(t,7.9,9.48)));
    if(t<2.55) pigment(ctx,t);
    else {
      ctx.save();ctx.globalAlpha=1-step(t,7.9,9.48);draw(plates.ink);ctx.restore();
    }
  }
  function schedule(){
    if(!raf && inView && !document.hidden && !reduced.matches)raf=requestAnimationFrame(run);
  }
  let still=false;
  function run(now){
    raf=0;
    if(!inView || reduced.matches || document.hidden || !plates) return;
    if(active && prev)elapsed=(elapsed+Math.min(.066,(now-prev)*.001))%9.6;
    prev=now;
    px+=(targetX-px)*.23;py+=(targetY-py)*.23;mix+=(hover-mix)*.16;
    const rest=elapsed>2.55&&elapsed<7.15&&mix<.002&&!hover;
    if(!still||!rest)paint(elapsed);
    still=rest;
    if(active || mix>.002 || hover) schedule();
  }
  function position(){
    const rect=page.getBoundingClientRect();
    const visible=Math.min(innerHeight,rect.bottom)-Math.max(0,rect.top);
    inView=visible>0;
    const amount=visible/Math.min(innerHeight,rect.height);
    active=amount>.26;
    if(!inView||!active)prev=0;
    if(!inView) {elapsed=0;mix=hover=0;still=false;return}
    if(!plates)return;
    if(reduced.matches) {
      mix=hover=0;
      print.style.removeProperty('transform');paint(4);return;
    }
    // Unfold from the near edge of the cover. Never consume wheel/touch events.
    const entering=rect.top>0;
    const open=entering?step(amount,.02,.68):1;
    const close=entering?0:1-step(amount,.15,.80);
    print.style.transform='translate3d('+(-4*(1-open)+2*close)+'%,'+(4*(1-open)-2*close)+'%,0) rotate(calc(var(--turn) + '+(12*(1-open)+3*close)+'deg)) scale('+(1-.09*(1-open))+')';
    schedule();
  }
  print.addEventListener('pointermove',e=>{
    if(reduced.matches || e.pointerType!=='mouse')return;
    const box=canvas.getBoundingClientRect();
    const x=e.clientX-box.left-box.width/2, y=e.clientY-box.top-box.height/2;
    // Invert the current rotation and scale, including the entrance transition.
    const inverse=new DOMMatrix(getComputedStyle(print).transform).inverse();
    targetX=(inverse.a*x+inverse.c*y)*W/canvas.clientWidth+W/2;
    targetY=(inverse.b*x+inverse.d*y)*H/canvas.clientHeight+H/2;
    if(mix<.01){px=targetX;py=targetY}
    hover=+(targetX>100&&targetX<1260&&targetY>348&&targetY<650);
    schedule();
  });
  print.addEventListener('pointerleave',()=>{hover=0;schedule()});
  page.addEventListener('notechange',()=>{if(plates)paint(elapsed)});
  let scrollFrame=0;
  function onScroll(){
    if(!scrollFrame)scrollFrame=requestAnimationFrame(()=>{scrollFrame=0;position()});
  }
  addEventListener('scroll',onScroll,{passive:true});
  reduced.addEventListener('change',position);
  document.addEventListener('visibilitychange',()=>{prev=0;position()});
  if ('ResizeObserver' in window) new ResizeObserver(()=>{resize();position()}).observe(page);
  else {addEventListener('resize',()=>{resize();position()});resize();position()}
})();
