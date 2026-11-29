// Artemis logo + thinking animation, ported from design/artemis_animation_reference.html (locked Nov 3, 2026).
// The star positions, poses, intro timing and drawing are the reference code. What changed for the app:
// - everything lives inside createDipper(), so the page can have several at once (sky, logo, thinking, intro);
// - the reference's buttons are replaced by methods: think(), done(), intro(onEnd);
// - options: background (fill + twinkling dots), stars (draw the Dipper), zoom (fit a small canvas),
//   boost (star size on a small canvas), reduced (reduced motion), nebula (soft colored clouds behind
//   the twinkling dots, a quieter cousin of the call screen's sky; only the chat background uses it),
//   fps (draw at most this many frames a second; the chat background uses 30, which looks the same
//   and costs about half the battery).
// At the reference size (900x360 css px) with zoom 1 and boost 1, it draws exactly like the reference.

function createDipper(cv, opts) {
  opts = opts || {};
  const background = opts.background !== false;
  const drawStars = opts.stars !== false;
  const zoom = opts.zoom || 1;
  const boost = opts.boost || 1;
  const reduced = !!opts.reduced;
  const useNebula = !!opts.nebula && background;

  const S=[[-48,-9],[-23.2,-14.7],[-8.5,-8],[10.2,-1.2],[15.3,14.7],[44.8,13.6],[48,-6.3]];
  const LD=[[-2.3,-20],[-5,-11.9],[-6.1,-2],[-1.6,7.5],[-5.9,11.6],[2.4,20],[6.1,14.3]];
  const mag=[1.86,2.23,1.77,3.31,2.44,2.37,1.79],lmag=[1.98,4.35,4.21,4.32,4.95,3.05,2.08];
  const O=[60,38];const home=S.map(s=>[O[0]+s[0],O[1]+s[1]]);
  const STY=["wave","orbit","chase","run"];
  const OSP=[1.0,-1.3,0.8,1.55,-0.95,0.7,-1.2];
  const pal={dark:{bg:"#0A1640",star:"#FFE066",little:"#8FD3FF",sky:"200,215,255",trail:"255,224,102",ltrail:"143,211,255",halo:"rgba(255,224,102,A)",lhalo:"rgba(143,211,255,A)"},
  light:{bg:"#9AD4F7",star:"#F5B700",little:"#FFFFFF",sky:"255,255,255",trail:"245,183,0",ltrail:"255,255,255",halo:"rgba(255,250,225,A)",lhalo:"rgba(40,90,170,A)"}};
  let mode="dark",thinking=false,intro=0,choice=reduced?"run":"cycle",orbOff=0,onIntroEnd=null,stopped=false;
  let fromS="logo",toS="logo",tStart=0,dur=1.8,snap=home.map(h=>h.slice()),last=home.map(h=>h.slice());
  let hist=S.map(()=>[]),lhist=S.map(()=>[]),shooters=[];
  const x=cv.getContext("2d");let W=0,H=0,sc,ox,oy,k1,dots=[];
  // k1 scales pixel sizes (star radius, trail width) so a small canvas keeps the reference's proportions.
  const REF_SC=Math.min(1800/120,720/76)*0.85;
  function size(){W=cv.width=cv.clientWidth*2;H=cv.height=cv.clientHeight*2;sc=Math.min(W/120,H/76)*0.85*zoom;ox=W/2-O[0]*sc;oy=H/2-O[1]*sc;k1=(sc/REF_SC)*boost;dots=Array.from({length:90},()=>({x:Math.random()*W,y:Math.random()*H,r:0.6+Math.random()*1.4,ph:Math.random()*6.3,sp:0.3+Math.random()*0.9,big:Math.random()<0.12}));}
  // The clouds are worked out once, at 1/8 of the screen's pixels, and stretched (which blurs them nicely).
  // The picture is a bit bigger than the screen so it can drift slowly without showing an edge.
  // Same recipe and colors as the call's sky, just fainter.
  const NEB={dark:{c1:[0.33,0.12,0.58],c2:[0.10,0.24,0.70],c3:[0.72,0.20,0.66],c4:[0.30,0.85,1.00],strength:0.55},
  light:{c1:[0.70,0.58,1.00],c2:[0.52,0.76,1.00],c3:[1.00,0.60,0.86],c4:[1.00,1.00,1.00],strength:0.55}};
  const nebSeed=[Math.random()*50,Math.random()*50];
  let neb=null,nebMode="";
  const fract=v=>v-Math.floor(v);
  function hash(px,py){const a=fract(px*0.1031),b=fract(py*0.1031),d=a*(b+33.33)+b*(a+33.33)+a*(a+33.33);return fract((a+d+b+d)*(a+d));}
  function noise(px,py){const ix=Math.floor(px),iy=Math.floor(py),fx=px-ix,fy=py-iy,ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy);
    const a=hash(ix,iy),b=hash(ix+1,iy),c=hash(ix,iy+1),d=hash(ix+1,iy+1);return a+(b-a)*ux+(c-a)*uy+(a-b-c+d)*ux*uy;}
  function fbm(px,py){let s=0,a=0.5;for(let i=0;i<5;i++){s+=a*noise(px,py);px=px*2.03+1.7;py=py*2.03+9.2;a*=0.5;}return s;}
  const smooth=(e0,e1,v)=>{const k=clamp((v-e0)/(e1-e0));return k*k*(3-2*k);};
  function makeNebula(){
    const w=Math.max(8,Math.ceil(W/8*1.12)),h=Math.max(8,Math.ceil(H/8*1.12)),c=NEB[mode];
    const cv2=document.createElement("canvas");cv2.width=w;cv2.height=h;
    const g=cv2.getContext("2d"),img=g.createImageData(w,h),D=img.data;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const ux=i/h,uy=1-j/h,px=ux*1.5+nebSeed[0],py=uy*1.5+nebSeed[1];
      const warp=fbm(px*1.2,py*1.2),n=fbm(px+warp*0.9,py+warp*0.9),m=fbm(px*2.1+warp*0.6+4,py*2.1+warp*0.6+4);
      const k1=smooth(0.35,0.75,m),k2=smooth(0.55,0.85,n*(0.5+m))*0.7,k3=Math.pow(smooth(0.62,0.95,n*m*1.9),2)*0.7;
      const band=Math.exp(-Math.pow((uy-0.9+ux*0.55)*2.2,2));
      const al=smooth(0.32,0.78,n)*(0.55+0.45*band)*c.strength,o=(j*w+i)*4;
      for(let ch=0;ch<3;ch++){const v=(c.c1[ch]+(c.c2[ch]-c.c1[ch])*k1);D[o+ch]=Math.min(255,((v+(c.c3[ch]-v)*k2)+c.c4[ch]*k3)*255);}
      D[o+3]=al*255;}
    g.putImageData(img,0,0);
    // Stretch it 4x once with a blur, so the stretch on screen doesn't show little squares.
    const big=document.createElement("canvas");big.width=w*4;big.height=h*4;
    const gb=big.getContext("2d");gb.filter="blur(10px)";gb.imageSmoothingQuality="high";gb.drawImage(cv2,-8,-8,w*4+16,h*4+16);
    neb=big;nebMode=mode;
  }
  function drawNebula(ts){
    if(!neb||nebMode!==mode||neb.width!==Math.max(8,Math.ceil(W/8*1.12))*4)makeNebula();
    // Drifts a few percent over about a minute and a half, back and forth.
    const ex=W*0.12,ey=H*0.12,dx=-ex/2+Math.sin(ts*0.07)*ex*0.45,dy=-ey/2+Math.cos(ts*0.05)*ey*0.45;
    x.imageSmoothingEnabled=true;x.imageSmoothingQuality="high";
    x.drawImage(neb,dx,dy,W+ex,H+ey);
  }
  const sine=k=>0.5-0.5*Math.cos(Math.PI*k);
  const lerp=(a,b,k)=>a+(b-a)*k,clamp=k=>Math.max(0,Math.min(1,k));
  const rot=(v,a)=>[v[0]*Math.cos(a)-v[1]*Math.sin(a),v[0]*Math.sin(a)+v[1]*Math.cos(a)];
  function shape(px,py,r){x.beginPath();for(let i=0;i<10;i++){const an=-Math.PI/2+i*Math.PI/5,rr=i%2?r*0.45:r;x.lineTo(px+Math.cos(an)*rr,py+Math.sin(an)*rr);}x.closePath();}
  function drawStar(px,py,r,col,a,halo){if(a<=0.01)return;x.save();x.globalAlpha=a;const g=x.createRadialGradient(px,py,0,px,py,r*2.6);g.addColorStop(0,halo.replace("A","0.4"));g.addColorStop(1,halo.replace("A","0"));x.fillStyle=g;x.beginPath();x.arc(px,py,r*2.6,0,6.3);x.fill();x.fillStyle=col;shape(px,py,r);x.fill();x.restore();}
  function pose(s,i,ts){
  if(s==="logo")return home[i];
  if(s==="snap")return snap[i];
  if(s==="wave")return[14+i*15.3,38+11*Math.sin(ts*2.2-i*0.75)];
  if(s==="orbit"){const u=ts+orbOff,r=7+i*3.4,a=u*OSP[i]+i*2.4,tilt=i*0.45;const v=rot([r*1.45*Math.cos(a),r*0.75*Math.sin(a)],tilt);return[O[0]+v[0],O[1]+v[1]];}
  if(s==="chase"){const u=ts*1.5-i*0.32,d=1+Math.sin(u)*Math.sin(u);return[O[0]+44*Math.cos(u)/d,O[1]+22*Math.sin(u)*Math.cos(u)/d];}
  return[home[i][0],home[i][1]+1.2*Math.sin(ts*1.4+i)];}
  function nextStyle(){if(choice!=="cycle")return choice;const opts=STY.filter(s=>s!==toS);return opts[Math.floor(Math.random()*opts.length)];}
  function go(to,d,t){if(to==="orbit")orbOff=Math.random()*40;snap=last.map(q=>q.slice());fromS="snap";toS=to;dur=d;tStart=t;}
  function startIntro(){intro=performance.now();hist=S.map(()=>[]);lhist=S.map(()=>[]);thinking=false;fromS="logo";toS="logo";}
  function trail(h,q,max,rgb,a){h.push(q);while(h.length>max)h.shift();for(let j=1;j<h.length;j++){x.strokeStyle=`rgba(${rgb},${(j/h.length*0.5*a).toFixed(2)})`;x.lineWidth=j/h.length*4*k1;x.beginPath();x.moveTo(h[j-1][0],h[j-1][1]);x.lineTo(h[j][0],h[j][1]);x.stroke();}}
  // Intro timing: HOLD still, TS travel + collapse, then little fade and spark.
  const HOLD=0.5,TS=3.2,R0=28,BS=0.56,LS=1.0,TURN=4*Math.PI,TH0=-Math.PI/2-TURN,BEND=0.55;
  const prog=k=>Math.pow(k,5)*(6-5*k);
  function place(sh,th,R,bend){const straight=rot(sh,th+Math.PI/2),c=rot([R,0],th);const rg=[O[0]+c[0]+straight[0],O[1]+c[1]+straight[1]];if(bend<=0.001)return rg;const a=th+sh[0]/R0,r=R0-sh[1],bt=[O[0]+r*Math.cos(a),O[1]+r*Math.sin(a)];return[lerp(rg[0],bt[0],bend),lerp(rg[1],bt[1],bend)];}
  function introPose(el){
  const k=clamp((el-HOLD)/TS),pr=prog(k),th=TH0+TURN*pr;
  const c=sine(clamp((k-0.5)/0.5)),R=R0*(1-c),bend=BEND*sine(clamp(pr/0.12))*Math.pow(1-c,1.5);
  const sB=lerp(BS,1,c);
  const big=S.map(s=>place([s[0]*sB,s[1]*sB],th,R,bend));
  const lit=LD.map((s,i)=>{const own=[s[1]*LS,-s[0]*LS],tg=rot([S[i][0]*sB,S[i][1]*sB],-Math.PI);const sh=[lerp(own[0],tg[0],c),lerp(own[1],tg[1],c)];return place(sh,th+Math.PI,R,bend);});
  return{big,lit,k};}
  let staticDrawn=false,lastDraw=0;
  const minGap=opts.fps?1000/opts.fps-2:0,step=opts.fps?60/opts.fps:1;
  let held=false;
  function frame(t){
  if(stopped)return;
  // On hold (behind the call screen): no drawing and no more frames until it's let go.
  if(held)return;
  if(minGap&&t-lastDraw<minGap){requestAnimationFrame(frame);return;}
  lastDraw=t;
  if(cv.clientWidth*2!==W||cv.clientHeight*2!==H){size();staticDrawn=false;}
  if(W===0||H===0){requestAnimationFrame(frame);return;}
  const p=pal[mode],ts=reduced&&!drawStars?0:t/1000;
  if(thinking&&choice==="cycle"&&t-tStart>dur*1000+5200)go(nextStyle(),2.4,t);
  const k=sine(clamp((t-tStart)/(dur*1000)));
  let pos=S.map((s,i)=>{const a=pose(fromS,i,ts),b=pose(toS,i,ts);return[lerp(a[0],b[0],k),lerp(a[1],b[1],k)];});
  const wRun=(fromS==="run"?1-k:0)+(toS==="run"?k:0);
  let grow=S.map(()=>1),alpha=S.map(()=>1),lpos=null,lalpha=0,maxT=20,spark=0;
  if(wRun>0.01){const pk=(ts*2.2)%9;grow=S.map((s,i)=>1+0.9*wRun*Math.exp(-Math.pow(i-pk,2)));}
  if(intro){const el=(t-intro)/1000,ip=introPose(el);pos=ip.big;lpos=ip.lit;
  const fi=clamp(el/0.5);alpha=S.map(()=>fi);
  const pe=el-(HOLD+TS);lalpha=fi*(1-clamp(pe/0.3));
  const sp=pe-0.45;if(sp>0&&sp<0.55){grow=S.map(()=>1+0.45*Math.sin(sp/0.55*Math.PI));spark=1-sp/0.55;}
  maxT=el<HOLD?2:28;if(pe>1.2){intro=0;if(onIntroEnd){const f=onIntroEnd;onIntroEnd=null;f();}}}
  last=pos.map(q=>q.slice());
  if(background){
    // Reduced motion: the sky is drawn once and stays still.
    if(!(reduced&&staticDrawn)){
      x.fillStyle=p.bg;x.fillRect(0,0,W,H);
      if(useNebula)drawNebula(ts);
      dots.forEach(d=>{const tw=0.5+0.5*Math.sin(ts*d.sp+d.ph);const a=mode==="dark"?0.08+0.45*tw:0.25+0.6*tw;x.fillStyle=`rgba(${p.sky},${a.toFixed(2)})`;if(d.big){shape(d.x,d.y,d.r*2.6);x.fill();}else{x.beginPath();x.arc(d.x,d.y,d.r*(mode==="dark"?1:1.3),0,6.3);x.fill();}});
      staticDrawn=true;
    }
  }else{x.clearRect(0,0,W,H);}
  // Shooting stars cross the background while a Dipper is in the Wave style (this one, or the one shootWhen() reports).
  const wWave=(fromS==="wave"?1-k:0)+(toS==="wave"?k:0);
  const waving=(thinking&&wWave>0.5)||(opts.shootWhen&&opts.shootWhen());
  if(background&&!reduced){
  // They start anywhere on the screen (before, only in the top third, so they never reached the bottom half).
  // On a tall phone screen they're a bit faster and longer, so they still look like streaks.
  if(waving&&Math.random()<0.012*step){const f=Math.max(1,Math.min(1.8,H/1400));shooters.push({x:W*(0.25+Math.random()*0.85),y:H*(-0.05+Math.random()*0.85),vx:-(10+Math.random()*8)*f,vy:(5+Math.random()*4)*f,life:1});}
  shooters=shooters.filter(s=>s.life>0);shooters.forEach(s=>{s.x+=s.vx*step;s.y+=s.vy*step;s.life-=0.022*step;const g=x.createLinearGradient(s.x,s.y,s.x-s.vx*9,s.y-s.vy*9);g.addColorStop(0,`rgba(${p.trail},${s.life.toFixed(2)})`);g.addColorStop(1,`rgba(${p.trail},0)`);x.strokeStyle=g;x.lineWidth=3;x.beginPath();x.moveTo(s.x,s.y);x.lineTo(s.x-s.vx*9,s.y-s.vy*9);x.stroke();});
  }
  if(drawStars){
  const P=pos.map(q=>[ox+q[0]*sc,oy+q[1]*sc]);
  P.forEach((q,i)=>trail(hist[i],q,maxT,p.trail,alpha[i]));
  let LP=null;if(lpos&&lalpha>0){LP=lpos.map(q=>[ox+q[0]*sc,oy+q[1]*sc]);LP.forEach((q,i)=>trail(lhist[i],q,maxT,p.ltrail,lalpha));}
  if(LP)LP.forEach((q,i)=>drawStar(q[0],q[1],(11-(lmag[i]-1.8)*1.3)*0.85*k1,p.little,lalpha,p.lhalo));
  P.forEach((q,i)=>{const r=(14-(mag[i]-1.8)*1.9)*k1*grow[i]*(1+0.06*Math.sin(ts*3+i));if(spark>0)drawStar(q[0],q[1],r*1.6,p.little,spark*0.5,p.lhalo);drawStar(q[0],q[1],r,p.star,alpha[i],p.halo);});
  }
  requestAnimationFrame(frame);}
  requestAnimationFrame(frame);

  return {
    think(){if(intro)intro=0;thinking=true;go(nextStyle(),1.8,performance.now());},
    done(){thinking=false;go("logo",2.2,performance.now());},
    intro(onEnd){if(reduced){if(onEnd)onEnd();return;}onIntroEnd=onEnd||null;startIntro();},
    isBusy(){return thinking||!!intro;},
    isWaving(){return thinking&&toS==="wave";},
    setMode(m){mode=m;staticDrawn=false;},
    stop(){stopped=true;},
    hold(on){if(on===held)return;held=on;if(!on&&!stopped){staticDrawn=false;requestAnimationFrame(frame);}},
  };
}
