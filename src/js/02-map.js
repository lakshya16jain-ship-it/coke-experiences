// ---------- world ----------
const WW=2000,WH=2400,MPP=5; // metres per world px
const AV={x:1010,y:1300};let tgt=null;
const ROADS={ns:[[300,'Westmount Rd'],[700,'King St'],[1000,'Weber St'],[1400,'Albert St'],[1800,'Phillip St']],ew:[[300,'Columbia St'],[900,'University Ave'],[1400,'Erb St'],[2100,'Victoria St']]};
const PINS=[
 {id:'exp',type:'exp',x:760,y:1470,get name(){return firstForWeek(CAP.fn?CAP.activeWeek:S.week)||'Weekly First'},where:'Waterloo demo map',pts:100,get what(){return 'Capture this week’s activity. Suggested photo evidence: '+(evidenceForWeek(CAP.fn?CAP.activeWeek:S.week)||'an activity photo')+'.'}},
 {id:'s1',type:'spot',x:1090,y:1240,name:'Desi grocer',where:'Kennedy Rd at Queen St',pts:20,what:'Coke Spot partner. Buy a Coca-Cola here and show your code at the till for bonus points.'},
 {id:'s2',type:'spot',x:1560,y:1640,name:'Food court',where:'Conestoga Mall',pts:20,what:'Coke Spot partner. Butter chicken poutine combo comes with a Coke Zero Sugar.'},
 {id:'s3',type:'spot',x:520,y:1150,name:'Corner store',where:'McLaughlin Rd area',pts:20,what:'Coke Spot partner. Buy a Coca-Cola here and show your code at the till for bonus points.'},
 {id:'s4',type:'spot',x:1240,y:1860,name:'Cinema',where:'Steeles Ave area',pts:20,what:'Coke Spot partner. Bollywood night every Thursday.'},
 {id:'s5',type:'spot',x:890,y:1720,name:'Shawarma & poutine',where:'Main St south',pts:20,what:'Coke Spot partner. Buy a Coca-Cola here and show your code at the till for bonus points.'},
 {id:'h1',type:'hub',x:1480,y:1180,name:'Cricket watch party',where:'Waterloo Park pavilion',pts:50,when:'Sat 7:00 pm',going:38,what:'Same match, same Coke. Big screen, chai and cold drinks. Check in on the night for +50.'},
 {id:'h2',type:'hub',x:820,y:1380,name:'Bhangra skate night',where:'Uptown Waterloo Public Square rink',pts:50,when:'Fri 8:00 pm',going:61,what:'Skates to borrow, music on, first-timers welcome. Check in on the night for +50.'},
 {id:'h3',type:'hub',x:1180,y:1540,name:'Desi Friendsgiving',where:'Waterloo Public Library, main branch',pts:50,what:''},
 {id:'h4',type:'hub',x:1660,y:1450,name:'Jobs and chai night',where:'Conestoga Mall, community room',pts:50,what:''}];
const HEAT=[[760,1460,1],[700,1400,.8],[1560,1640,.95],[1480,1180,.85],[1090,1240,.7],[890,1720,.5],[1240,1860,.55],[520,1150,.35],[1750,720,.4],[1200,1450,.3],[600,1650,.3],[1350,1000,.25]];

// ---------- map render ----------
// map palette follows light or dark appearance
const MAPL={land:'#F3F1EC',water:'#A9D2EE',park:'#CBE6BE',block:'#E8E5DE',street:'#FFFFFF',main:'#FCE3A6',mainEdge:'#F2C46B',parkTxt:'#3C7A2E',waterTxt:'#2D6E9E',roadTxt:'#8A7650',txt:'#000000',txt2:'#5E5E63',halo:'rgba(255,255,255,.9)'};
const MAPD={land:'#1E1F22',water:'#173446',park:'#1F3322',block:'#27282C',street:'#34363B',main:'#5A4A2A',mainEdge:'#6E5A30',parkTxt:'#8FC48A',waterTxt:'#7FB6DA',roadTxt:'#C9B48A',txt:'#FFFFFF',txt2:'#B9B9BE',halo:'rgba(0,0,0,.75)'};
let MC=MAPL;
function isDark(){const t=document.documentElement.dataset.theme;return t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches)}

const cv=$('#map'),cx=cv.getContext('2d');let dpr=1,VW=0,VH=0,Z=.82,cam={x:AV.x,y:AV.y+80};
function size(){dpr=Math.min(2,devicePixelRatio||1);VW=cv.clientWidth;VH=cv.clientHeight;cv.width=VW*dpr;cv.height=VH*dpr}
const ro=new ResizeObserver(size);ro.observe(cv);
const w2s=(x,y)=>[(x-cam.x)*Z+VW/2,(y-cam.y)*Z+VH/2];
let rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(7);
const BLOCKS=[];for(let x=0;x<WW;x+=100)for(let y=0;y<WH;y+=100){if(rnd()<.8)BLOCKS.push([x+14+rnd()*8,y+14+rnd()*8,58+rnd()*14,58+rnd()*14,rnd()])}
const PARKS=[[1430,1040,260,220,'Waterloo Park'],[730,1430,110,90,'Silver Lake'],[200,2150,300,180,'Conservation area'],[1100,500,180,150,'Sports fields']];
const inPark=(x,y)=>PARKS.some(p=>x>p[0]-10&&x<p[0]+p[2]+10&&y>p[1]-10&&y<p[1]+p[3]+10)||Math.hypot(x-1750,y-700)<190;
// heat layer (low-res, built once)
const hc=document.createElement('canvas');hc.width=WW/8;hc.height=WH/8;
{const h=hc.getContext('2d');h.globalCompositeOperation='lighter';
 const pts=[...HEAT];for(let i=0;i<60;i++){const b=HEAT[Math.floor(rnd()*HEAT.length)];pts.push([b[0]+(rnd()-.5)*260,b[1]+(rnd()-.5)*260,.18+rnd()*.2])}
 for(const[x,y,v]of pts){const g=h.createRadialGradient(x/8,y/8,0,x/8,y/8,15);g.addColorStop(0,`rgba(0,0,0,${.6*v})`);g.addColorStop(1,'rgba(0,0,0,0)');h.fillStyle=g;h.fillRect(x/8-15,y/8-15,30,30)}
 const d=h.getImageData(0,0,hc.width,hc.height),a=d.data;
 const ramp=[[255,214,90],[255,138,0],[227,0,27],[138,0,16]];
 for(let i=0;i<a.length;i+=4){const v=Math.min(1,a[i+3]/255*1.4);if(v<.08){a[i+3]=0;continue}const f=v*(ramp.length-1),k=Math.min(ramp.length-2,Math.floor(f)),t=f-k;for(let c=0;c<3;c++)a[i+c]=ramp[k][c]+(ramp[k+1][c]-ramp[k][c])*t;a[i+3]=Math.min(165,25+v*170)}
 h.globalCompositeOperation='copy';h.putImageData(d,0,0)}

function star(c,x,y,r){c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.45:r;c.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}c.closePath()}
function label(t,x,y,size,col,w=600){cx.font=`${w} ${size}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;cx.textAlign='center';cx.lineWidth=4;cx.strokeStyle=MC.halo;cx.strokeText(t,x,y);cx.fillStyle=col;cx.fillText(t,x,y)}
function draw(ts){
 const t=ts/1000;
 if(tgt){const dx=tgt.x-AV.x,dy=tgt.y-AV.y,d=Math.hypot(dx,dy),st=Math.min(d,6);if(d<1){AV.x=tgt.x;AV.y=tgt.y;const p=tgt.pin;tgt=null;openPin(p)}else{AV.x+=dx/d*st;AV.y+=dy/d*st;cam.x+=(AV.x-cam.x)*.08;cam.y+=(AV.y+80-cam.y)*.08}}
 MC=isDark()?MAPD:MAPL;cx.setTransform(dpr,0,0,dpr,0,0);cx.fillStyle=MC.land;cx.fillRect(0,0,VW,VH);
 cx.save();cx.translate(VW/2,VH/2);cx.scale(Z,Z);cx.translate(-cam.x,-cam.y);
 // water
 cx.fillStyle=MC.water;cx.beginPath();cx.ellipse(1750,700,170,120,.3,0,7);cx.fill();
 cx.strokeStyle=MC.water;cx.lineWidth=26;cx.lineCap='round';cx.beginPath();cx.moveTo(-50,1900);cx.bezierCurveTo(400,1700,600,1250,820,1050);cx.bezierCurveTo(1000,880,1150,600,1300,-50);cx.stroke();
 // parks
 cx.fillStyle=MC.park;for(const p of PARKS){cx.beginPath();cx.roundRect(p[0],p[1],p[2],p[3],28);cx.fill()}
 // blocks
 for(const b of BLOCKS){if(inPark(b[0]+30,b[1]+30))continue;cx.fillStyle=MC.block;cx.beginPath();cx.roundRect(b[0],b[1],b[2],b[3],8);cx.fill()}
 // minor streets
 cx.strokeStyle=MC.street;cx.lineWidth=10;cx.lineCap='butt';cx.beginPath();for(let x=0;x<=WW;x+=100){cx.moveTo(x,0);cx.lineTo(x,WH)}for(let y=0;y<=WH;y+=100){cx.moveTo(0,y);cx.lineTo(WW,y)}cx.stroke();
 // arterials
 cx.strokeStyle=MC.mainEdge;cx.lineWidth=26;cx.beginPath();for(const[x]of ROADS.ns){cx.moveTo(x,0);cx.lineTo(x,WH)}for(const[y]of ROADS.ew){cx.moveTo(0,y);cx.lineTo(WW,y)}cx.stroke();
 cx.strokeStyle=MC.main;cx.lineWidth=18;cx.stroke();
 // heat
 if(S.heat){cx.globalAlpha=.7+.1*Math.sin(t*2);cx.imageSmoothingEnabled=true;cx.drawImage(hc,0,0,WW,WH);cx.globalAlpha=1}
 cx.restore();
 // labels in screen space
 for(const p of PARKS){const[sx,sy]=w2s(p[0]+p[2]/2,p[1]+22);label(p[4],sx,sy,12,MC.parkTxt)}
 {const[sx,sy]=w2s(1750,700);label('Professor’s Lake',sx,sy+4,12,MC.waterTxt)}
 {const[sx,sy]=w2s(700,1330);label('Downtown',sx-60,sy,12,MC.txt2,700)}
 for(const[x,n]of ROADS.ns){const[sx,sy]=w2s(x,cam.y-VH/2/Z+120);cx.save();cx.translate(sx,sy);cx.rotate(-Math.PI/2);label(n,0,4,11,MC.roadTxt,700);cx.restore()}
 for(const[y,n]of ROADS.ew){const[sx,sy]=w2s(cam.x-VW/2/Z+70,y);label(n,sx,sy+4,11,MC.roadTxt,700)}
 // range ring + avatar
 const[ax,ay]=w2s(AV.x,AV.y);
 cx.fillStyle='rgba(244,0,9,.08)';cx.strokeStyle='rgba(244,0,9,.35)';cx.lineWidth=2;cx.beginPath();cx.arc(ax,ay,RANGE*Z,0,7);cx.fill();cx.stroke();
 drawLive(t);
 // pins
 for(const p of PINS){const[sx,sy]=w2s(p.x,p.y);if(sx<-40||sx>VW+40||sy<-60||sy>VH+40)continue;
  const done=(p.type==='exp'&&S.weekDone)||(p.type==='spot'&&S.spots.includes(p.id));
  const bob=p.type==='exp'&&!done?Math.sin(t*3)*4:0,y=sy-24+bob;
  cx.fillStyle='rgba(0,0,0,.18)';cx.beginPath();cx.ellipse(sx,sy,10,4,0,0,7);cx.fill();
  const col=done?'#A8A2A3':p.type==='exp'?'#D89B12':p.type==='hub'?'#0A66D1':'#F40009',r=p.type==='exp'?20:15;
  cx.fillStyle=col;cx.beginPath();cx.arc(sx,y,r,Math.PI*.8,Math.PI*2.2);cx.lineTo(sx,sy);cx.closePath();cx.fill();
  cx.strokeStyle='#fff';cx.lineWidth=3;cx.stroke();
  cx.fillStyle='#fff';
  if(p.type==='exp'){star(cx,sx,y,10);cx.fill()}
  else if(p.type==='spot'){cx.beginPath();cx.roundRect(sx-5,y-8,10,16,3);cx.fill();cx.fillStyle=col;cx.fillRect(sx-5,y-4,10,2)}
  else{cx.beginPath();cx.arc(sx-4,y-3,3.5,0,7);cx.arc(sx+4,y-3,3.5,0,7);cx.fill();cx.beginPath();cx.roundRect(sx-9,y+2,18,6,3);cx.fill()}
  if(p.type==='exp'&&!done){cx.strokeStyle='rgba(245,178,27,.6)';cx.lineWidth=3;cx.beginPath();cx.arc(sx,sy,14+(t*30%30),0,7);cx.stroke()}
  if(Z>.7)label(p.name,sx,sy+16,11,MC.txt,700)}
 const pul=(t%1.6)/1.6;cx.fillStyle=`rgba(244,0,9,${.35*(1-pul)})`;cx.beginPath();cx.arc(ax,ay,14+pul*26,0,7);cx.fill();
 cx.fillStyle='#fff';cx.beginPath();cx.arc(ax,ay,15,0,7);cx.fill();cx.fillStyle='#F40009';cx.beginPath();cx.arc(ax,ay,11,0,7);cx.fill();
 cx.fillStyle='#fff';cx.font='700 12px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';cx.textAlign='center';cx.fillText('A',ax,ay+4);
 requestAnimationFrame(draw)}
const RANGE=90;
// pan + tap
let drag=null;
cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,cx:cam.x,cy:cam.y,moved:0};cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing'});
cv.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved=Math.max(drag.moved,Math.hypot(dx,dy));cam.x=Math.max(0,Math.min(WW,drag.cx-dx/Z));cam.y=Math.max(0,Math.min(WH,drag.cy-dy/Z))});
cv.addEventListener('pointerup',e=>{cv.style.cursor='grab';if(drag&&drag.moved<6){const r=cv.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;let best=null,bd=34;for(const p of PINS){const[sx,sy]=w2s(p.x,p.y),d=Math.hypot(sx-px,sy-24-py);if(d<bd){bd=d;best=p}}if(best)openPin(best)}drag=null});
cv.addEventListener('wheel',e=>{e.preventDefault();Z=Math.max(.5,Math.min(1.4,Z*(e.deltaY<0?1.1:.9)))},{passive:false});
$('#meBtn').onclick=()=>{cam.x=AV.x;cam.y=AV.y+80};
$('#heatBtn').onclick=()=>{S.heat=!S.heat;save();syncHeat();toast(S.heat?'Hot spots on: where newcomers checked in this week':'Hot spots off')};
function syncHeat(){$('#heatBtn').classList.toggle('on',S.heat);$('#heatBtn').setAttribute('aria-pressed',S.heat);$('#legend').classList.toggle('show',S.heat)}
$('#weekCard').onclick=()=>{const p=PINS[0];cam.x=p.x;cam.y=p.y+80;openPin(p)};

