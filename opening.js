(async () => {
  const opening = document.querySelector('.opening');
  const photo = opening.querySelector('img');
  const canvas = opening.querySelector('.opening-motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const c = canvas.getContext('2d');
  if (!c) return;
  try { await photo.decode(); } catch { return; }
  const W = photo.naturalWidth, H = photo.naturalHeight;
  // The masks are specific to this cover. Keep a replacement image intact.
  if (W !== 1672 || H !== 941) return;
  const clamp = x => Math.min(1,Math.max(0,x));
  const smooth = x => { x=clamp(x); return x*x*(3-2*x) };
  const ramp = (a,b,x) => smooth((x-a)/(b-a));
  const wave = (t,start,peak,end) => ramp(start,peak,t)*(1-ramp(peak,end,t));
  function surface(w,h) {
    const el=document.createElement('canvas'); el.width=w;el.height=h;
    return el.getContext('2d');
  }
  function fill(g,path,color) {g.fillStyle=color;g.fill(new Path2D(path))}
  function crop(g,path,paint) {
    g.save();g.clip(new Path2D(path));paint();g.restore();
  }
  function light(g,x,y,w,h,col,alpha) {
    g.save();g.translate(x,y);g.scale(w,h);
    g.globalAlpha=clamp(alpha);
    const shade=g.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,col);shade.addColorStop(1,'transparent');
    g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore();
  }
  // All joints and contact points are measured in the original cover's coordinates.
  const head='M661 643 Q626 564 693 494 Q707 476 724 465 C729 370 810 331 888 410 Q935 407 974 426 C1021 383 1084 424 1067 503 Q1072 518 1078 550 C1106 656 1052 766 946 775 Q915 776 882 751 L846 739 Q811 727 781 703 Q741 695 698 656 Z';
  const cuff='M0 909 L370 717 L463 752 Q472 735 482 730 C480 673 546 612 634 629 Q673 632 714 664 Q763 699 759 757 Q755 822 687 840 L642 857 L595 941 L0 941Z';
  const scene=surface(W,H);
  scene.drawImage(photo,0,0);
  // Restore the blue wall and occluded type beneath the moving hood.
  const wall=scene.createLinearGradient(620,425,1080,655);
  wall.addColorStop(0,'#071442');wall.addColorStop(.6,'#051957');wall.addColorStop(1,'#042886');
  fill(scene,'M635 625 Q610 525 706 450 L738 445 L738 343 L1065 345 L1077 478 L1091 603 L1070 702 L1026 744 L886 751 L683 639Z',wall);
  light(scene,665,565,105,150,'#062786',.6);
  light(scene,1076,608,114,170,'#02278a',.48);
  scene.drawImage(photo,1066,315,147,130,741,315,146,130);
  fill(scene,'M899 319 H942 V396 H999 V439 H899Z M1014 319 H1056 V438 H1014Z','#fcfbf8');
  scene.drawImage(photo,887,306,174,86,887,306,174,86);
  // Leave the jacket behind the moving hand. The table edge stays stationary.
  const blue=scene.createLinearGradient(0,738,535,850);
  blue.addColorStop(0,'#101d57');blue.addColorStop(.78,'#081752');blue.addColorStop(1,'#031344');
  // Blend the restored wall into the photograph away from the moving edge.
  const behindArm = new Path2D('M-35 920 L368 707 L458 740 L478 723 Q510 602 641 627 L643 684 L564 766 L548 982 H-35Z');
  scene.save();
  scene.lineJoin='round';
  scene.strokeStyle=blue;
  for (let width=76; width>=4; width-=4) {
    scene.lineWidth=width;
    scene.globalAlpha=4/width;
    scene.stroke(behindArm);
  }
  scene.restore();
  scene.fillStyle=blue;
  scene.fill(behindArm);
  // Soft spill behind the cuff, independent of the foreground outline.
  light(scene,578,652,140,72,'#063cbb',.58);
  const fade=scene.createLinearGradient(0,805,0,941);
  fade.addColorStop(0,'rgba(20,27,50,0)');fade.addColorStop(1,'#141b32');
  scene.fillStyle=fade;scene.fillRect(0,805,W,136);
  // A single moving foreground carries the cuff, fingers, paper and its lower edge.
  const hand=surface(900,1090);
  hand.translate(100,0);
  crop(hand,cuff,()=>hand.drawImage(photo,0,0));
  // Continue the sheet beyond the left crop and taper its visible underside.
  const front=hand.createLinearGradient(0,943,550,1000);
  front.addColorStop(0,'#eee7f4');front.addColorStop(.5,'#f8e6e7');front.addColorStop(1,'#ffede0');
  fill(hand,'M-95 961 L1 911 L1 941 L560 941 L477 1061 L-95 976Z',front);
  for (let x=-86;x<1;x++) hand.drawImage(photo,0,905,1,36,x,905-x*.52,1.2,36);
  for (let i=0;i<121;i++){
    const w=559-.69*i, edge=35*(1-Math.pow(i/121,2));
    hand.drawImage(photo,0,940,559,1,0,940+i,w+1,1.3);
    hand.drawImage(photo,559,940,35,1,w,940+i,edge,1.3);
  }
  hand.globalCompositeOperation='destination-out';
  fill(hand,'M-90 976 L477 1061 H-90Z','#000');
  hand.globalCompositeOperation='source-over';
  // Bake the contact shadow once instead of blurring a full layer on every frame.
  const foreground=surface(900,1090);
  foreground.save();
  foreground.beginPath();
  foreground.rect(0,900,900,190);
  foreground.clip();
  foreground.shadowColor='rgba(3,7,22,.45)';
  foreground.shadowOffsetX=9;
  foreground.shadowOffsetY=12;
  foreground.shadowBlur=16;
  foreground.drawImage(hand.canvas,0,0);
  foreground.restore();
  foreground.drawImage(hand.canvas,0,0);
  const hood=surface(500,450);
  hood.translate(-620,-342);
  crop(hood,head,()=>hood.drawImage(photo,0,0));
  const monitor='M1204 552 L1537 520 L1527 731 L1186 735Z';
  function pose(x,y,dx,dy,r,scale) {
    c.translate(x+dx,y+dy);c.rotate(r);c.scale(scale,scale);c.translate(-x,-y);
  }
  // Replace only the visible lids. The two dark beads on the hat never blink.
  function eye(x,y,r,shut,look,near) {
    if(shut<.001 && look<.001)return;
    c.save();c.translate(x,y);c.rotate(.355);
    const skin=c.createRadialGradient(0,0,6,0,0,16);
    const tint=near?'255,177,137':'252,166,127';
    skin.addColorStop(0,'rgb('+tint+')');skin.addColorStop(.55,'rgb('+tint+')');
    skin.addColorStop(1,'rgba('+tint+',0)');
    c.globalAlpha=clamp(look*5+shut*6);c.fillStyle=skin;c.fillRect(-17,-17,34,34);
    c.globalAlpha=1;
    c.translate(-look*1.6,look*1.9+shut*2.2);
    if(shut<.97){
      c.save();c.scale(1,1-shut);c.beginPath();c.ellipse(0,0,r+.7,10.9,0,0,Math.PI*2);c.clip();
      c.rotate(-.355);c.drawImage(photo,x-14,y-14,28,28,-14,-14,28,28);c.restore();
    }
    if(shut>.4){
      c.globalAlpha=ramp(.4,.88,shut);c.lineCap='round';c.strokeStyle='#48201b';c.lineWidth=3.5;
      c.beginPath();c.moveTo(-r+1,0);c.quadraticCurveTo(0,5.8,r-1,0);c.stroke();
    }
    c.restore();
  }
  function render(time) {
    const t=time%9.6, breath=Math.sin(time*Math.PI/2.4);
    const nod=wave(t,.32,1.16,2.44)+.53*wave(t,6.2,6.88,7.9);
    const gaze=wave(t,.22,.84,2.07)+.65*wave(t,6,6.55,7.4);
    const blink=[.56,2.26,5.53,7.66].reduce((v,b)=>v+wave(t,b,b+.096,b+.239),0);
    const reach=ramp(.63,2.13,t)-ramp(6.57,9.34,t);
    const drift=wave(t,1.42,2.02,2.8);
    const open=ramp(0,1.2,time);
    const headRoll=-.014*breath+.038*nod+.009*mx;
    const approach=.953+.051*reach+.005*drift;
    c.clearRect(0,H,W,canvas.height-H);
    c.drawImage(scene.canvas,0,0);
    // Restore the lower jacket with its seam hidden under the shoulder.
    c.save();
    crop(c,'M638 695 Q790 680 910 776 Q954 798 963 873 L647 894Z',()=>{
      pose(850,887,0,-1.4*breath,0,1+.007*breath);
      c.drawImage(photo,620,660,360,233,620,660,360,233);
    });
    c.restore();
    c.save();
    pose(875,749,2*mx-3*nod,-4.2*breath+5*nod+2*my,headRoll,1+.009*reach);
    c.drawImage(hood.canvas,620,342);
    eye(877,654.5,9.6,blink,gaze,true);
    eye(940.7,679.5,8.8,blink,gaze,false);
    c.restore();
    c.save();
    pose(730,741,9*mx-5*reach,4*my+4*reach-1.75*breath,-.012*reach,approach);
    c.drawImage(foreground.canvas,-100,0);
    c.restore();
    c.save();c.globalCompositeOperation='screen';
    const glow=.5+.5*Math.sin(time*1.39-.8);
    crop(c,monitor,()=>{
      light(c,1360,634,254,157,'#3778ff',.12+.13*glow);
      const sweep=ramp(2.25,5.6,t);
      if(sweep>0&&sweep<1){
        c.translate(1020+740*sweep,636);c.rotate(.47);
        light(c,0,0,98,422,'#9ce0ff',.25);
      }
    });
    light(c,1140,901,280,48,'#125fff',.08+.26*glow);
    light(c,1488,869,245,54,'#ff994c',.12+.12*(1-glow));
    light(c,1042,535,129,245,'#2866fa',.085*glow);
    c.restore();
    if(open<1) {
      c.fillStyle='rgba(2,7,28,'+(.78*(1-open))+')';c.fillRect(0,0,W,H);
      c.save();c.globalCompositeOperation='screen';
      light(c,1362,640,439,322,'#085dda',wave(time,0,.46,1.2)*.47);
      c.restore();
    }
  }

  let mx=0, my=0, tx=0, ty=0;
  let elapsed=0, last=0, raf=0, visible=false;
  function tick(now) {
    if (last) elapsed+=Math.min(.08,(now-last)/1000);
    last=now;
    mx+=(tx-mx)*.075;
    my+=(ty-my)*.075;
    render(elapsed);
    canvas.hidden=false;
    raf=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(raf);
    last=0;
    if (reduced.matches) canvas.hidden=true;
    else if (visible && !document.hidden) raf=requestAnimationFrame(tick);
  }
  opening.addEventListener('pointermove',event=>{
    if (event.pointerType!=='mouse' || reduced.matches) return;
    const box=photo.getBoundingClientRect();
    tx=2*clamp((event.clientX-box.left)/box.width)-1;
    ty=2*clamp((event.clientY-box.top)/box.height)-1;
  });
  opening.addEventListener('pointerleave',()=>{tx=ty=0});
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    sync();
  }).observe(opening);
})();
