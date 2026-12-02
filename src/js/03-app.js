// ---------- sheet ----------
const dist=p=>Math.hypot(p.x-AV.x,p.y-AV.y);
function sheet(html){$('#sheetBody').innerHTML=html;const opening=!$('#sheet').classList.contains('show');$('#sheet').classList.add('show');$('#scrim').classList.add('show');FX.stagger($('#sheetBody').children,{y:10,gap:.03,delay:opening?.12:0,max:12})}
function closeSheet(){$('#sheet').classList.remove('show');$('#scrim').classList.remove('show');EVS.open=null}
$('#scrim').onclick=closeSheet;
function openPin(p){
 $('#coach').style.opacity=0;
 if(p.type==='hub'&&p.ev){const e=EVENTS.find(x=>x.id===p.ev);if(e)return openEvent(e)}
 const d=dist(p),near=d<=RANGE,m=Math.round(d*MPP/10)*10,mins=Math.max(1,Math.round(d*MPP/80));
 const done=(p.type==='exp'&&S.weekDone)||(p.type==='spot'&&S.spots.includes(p.id));
 const tag=p.type==='exp'?`<span class="tag gold">Week ${S.week} Experience</span>`:p.type==='hub'?'<span class="tag purple">Event hub</span>':'<span class="tag">Coke Spot partner</span>';
 const facts=`<div class="facts"><span><b>${near?'You’re here':m>=1000?(m/1000).toFixed(1)+' km':m+' m'}</b>${near?'':', '+mins+' min walk'}</span><span><b>+${p.pts}</b> pts</span>${p.when?`<span><b>${p.when}</b></span><span><b>${p.going}</b> going</span>`:''}</div>`;
 let btn;
 if(done)btn='<button class="btn" disabled>Done this week</button>';
 else if(!near)btn=`<button class="btn" id="walk">Walk there</button>`;
 else if(p.type==='hub')btn=`<button class="btn" id="go">I’m going</button>`;
 else btn=`<button class="btn" id="go">${p.type==='exp'?'Check in':'Buy here: show QR at till'}</button>`;
 sheet(`${tag}<h3 id="shT">${p.name}</h3><div style="color:var(--mute)">${p.where}</div>${facts}<p style="margin:0 0 16px">${p.what}</p>${btn}<button class="btn ghost" style="margin-top:10px" id="later">Not now</button>`);
 $('#later').onclick=closeSheet;
 const w=$('#walk');if(w)w.onclick=()=>{closeSheet();const d=dist(p),k=(d-RANGE*.6)/d;tgt={x:AV.x+(p.x-AV.x)*k,y:AV.y+(p.y-AV.y)*k,pin:p};toast('Walking… keep the app open')};
 const g=$('#go');if(g)g.onclick=()=>{closeSheet();if(p.type==='hub')toast('Saved. Check in on the night for +50 pts');else startFlow(p)};
}

// ---------- image helpers ----------
function loadImg(src){return new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src})}
async function shrink(blob,max=1024,q=.82){const u=URL.createObjectURL(blob);try{const im=await loadImg(u);const k=Math.min(1,max/Math.max(im.width,im.height));const c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(r,'image/jpeg',q))}finally{URL.revokeObjectURL(u)}}
// A realistic receipt drawn with today's date, so the sample always passes the date check.
async function sampleReceipt(){
 const c=document.createElement('canvas');c.width=620;c.height=980;const x=c.getContext('2d');
 x.fillStyle='#ECE8E1';x.fillRect(0,0,620,980);x.save();x.translate(310,490);x.rotate(-.012);x.translate(-280,-460);
 x.fillStyle='#FFFEF9';x.fillRect(0,0,560,920);x.fillStyle='#1E1E1E';
 const d=new Date(),ds=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 const L=[['c','SPICE BAZAAR GROCERS',30,'bold'],['c','24 KING ST N, WATERLOO ON',20],['c','TEL 519-555-0172',20],['',''],
  ['r','BASMATI RICE 4KG','12.99'],['r','COCA-COLA ZERO 500ML','2.79'],['r','PARLE-G BISCUITS 2 @ 1.79','3.58'],['r','PANEER 400G','5.49'],['',''],
  ['r','SUBTOTAL','24.85'],['r','HST 13%','0.36'],['r','TOTAL','25.21',30,'bold'],['',''],['r','DEBIT','25.21'],['',''],['c',`${ds}  18:42`,22],['c','TRANS 0042  REG 2',20],['c','THANK YOU!',22]];
 let y=70;for(const l of L){const c=l[0]==='c',sz=(c?l[2]:l[3])||22,wt=(c?l[3]:l[4])||'';x.font=`${wt} ${sz}px "Courier New", monospace`;
  if(c){x.textAlign='center';x.fillText(l[1],280,y)}else if(l[0]==='r'){x.textAlign='left';x.fillText(l[1],30,y);x.textAlign='right';x.fillText(l[2],530,y)}y+=l[0]?sz+18:22}
 x.restore();const id=x.getImageData(0,0,620,980),a=id.data;for(let i=0;i<a.length;i+=4){const n=(Math.random()-.5)*18;a[i]+=n;a[i+1]+=n;a[i+2]+=n}x.putImageData(id,0,0);
 return await new Promise(r=>c.toBlob(r,'image/jpeg',.9))}

// ---------- OCR (Tesseract, runs on the phone) ----------
let ocrW=null;
function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
// The language model ships as base64 text; it is put in the browser cache Tesseract reads first.
async function seedLang(){
 const key='./eng.traineddata';
 const open=()=>new Promise((ok,no)=>{const r=indexedDB.open('keyval-store');r.onupgradeneeded=()=>r.result.createObjectStore('keyval');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
 const idb=await open();
 const has=await new Promise(ok=>{const q=idb.transaction('keyval').objectStore('keyval').get(key);q.onsuccess=()=>ok(!!q.result);q.onerror=()=>ok(false)});
 if(!has){const b64=await (await fetch('tess/lang/eng.traineddata.gz.b64.txt')).text();const bin=atob(b64.trim());const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  await new Promise((ok,no)=>{const t=idb.transaction('keyval','readwrite');t.objectStore('keyval').put(u,key);t.oncomplete=ok;t.onerror=()=>no(t.error)})}
 idb.close()}
async function ocr(blob,onProg){
 if(!window.Tesseract)await loadScript('tess/tesseract.min.js');
 if(!ocrW){await seedLang();ocrW=await Tesseract.createWorker('eng',1,{workerPath:abs('tess/worker.min.js'),corePath:abs('tess/core'),langPath:abs('tess/lang'),workerBlobURL:false,logger:m=>{if(m.status==='recognizing text')onProg(m.progress)}})}
 const {data}=await ocrW.recognize(blob);return data.text||''}
const BRANDS=[['Coca-Cola',/c[o0]ca\s*[-\s]?\s*c[o0]la|cocacola/i],['Coke Zero',/c[o0]ke\s*zer[o0]/i],['Diet Coke',/diet\s*c[o0]ke/i],['Coke',/\bc[o0]ke\b/i],['Sprite',/spr[i1l]te/i],['Fanta',/fanta/i],['Powerade',/powerade/i],['Dasani',/dasani/i],['smartwater',/smart\s*water/i],['vitaminwater',/vitamin\s*water/i],['Minute Maid',/minute\s*maid/i],['Fuze',/\bfuze\b/i],['Gold Peak',/gold\s*peak/i],['Thums Up',/thums\s*up/i],['Limca',/limca/i]];
const MON='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
function parseReceipt(text){
 const lines=text.split('\n').map(s=>s.trim()).filter(Boolean);
 const hit=lines.map(l=>{for(const[b,re]of BRANDS)if(re.test(l))return b;return null});
 const items=lines.filter((l,i)=>hit[i]);
 let date=null;const T=text.replace(/[Oo](?=\d)|(?<=\d)[Oo]/g,'0');
 let m=T.match(/(20\d\d)[-\/.](\d{1,2})[-\/.](\d{1,2})/);if(m)date=new Date(+m[1],+m[2]-1,+m[3]);
 if(!date&&(m=T.match(/\b(\d{1,2})[-\/.](\d{1,2})[-\/.](20\d\d|\d\d)\b/))){let a=+m[1],b=+m[2],y=+m[3];if(y<100)y+=2000;date=a>12?new Date(y,b-1,a):new Date(y,a-1,b)}
 if(!date&&(m=T.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}),?\s+(20\d\d)/i)))date=new Date(+m[3],MON.indexOf(m[1].toLowerCase().slice(0,3)),+m[2]);
 const tm=T.match(/(?:^|\n)\s*(?:grand\s*)?total[^\d\n]{0,14}\$?\s*(\d{1,4}[.,]\d{2})/i)||T.match(/total[^\d\n]{0,14}\$?\s*(\d{1,4}[.,]\d{2})/i);
 const days=date?(Date.now()-date.getTime())/864e5:null;
 return {lines,hit,items,brand:items.length?hit.find(Boolean):null,date,dateOK:days!=null&&days>-1.5&&days<8,total:tm?tm[1].replace(',','.'):null,store:lines[0]||''}}
async function receiptHash(text){const n=text.toLowerCase().replace(/[^a-z0-9]/g,'');const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(n));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,40)}
async function isDuplicate(h){if(S.receipts.includes(h))return true;if(CAP.db){try{const s=await CAP.db.doc('receipts/'+h).get();return s.exists}catch(e){}}return false}

// ---------- Claude checks (photo + receipt second look) ----------
async function askJSON(prompt,blob){
 const s=CAP.sample;if(!s||!CAP.imgs)throw{code:'unavailable'};
 const img=await shrink(blob,1024,.8);
 const r=await s(prompt,{images:[img],modelTier:'default',cache:false});
 const t=r.text||'';const a=t.indexOf('{'),b=t.lastIndexOf('}');return JSON.parse(t.slice(a,b+1))}
const photoPrompt=p=>`You verify check-ins for "Coca-Cola Experiences", an app where newcomers to Canada complete a weekly "First".
This week's First: "${p.name}" at ${p.where}. Task: ${p.what}
Look at the attached photo and reply with ONLY this JSON, no other text:
{"matches_task":true|false,"photo_of_a_screen":true|false,"outdoors":true|false,"people":0,"verdict":"pass"|"review"|"fail","reason":"one short plain sentence about what you see","caption":"a warm first-person social caption, 8 to 14 words, no hashtags, no emoji"}
Rules: "pass" only if the photo plausibly shows this First and is not simply a photo of a screen. Watching events may include a screen if the surrounding scene shows a genuine watch setting. Indoors or outdoors are both valid when appropriate for the activity. "review" if unsure. "fail" if it clearly does not match.`;
const receiptPrompt=`Read this shopping receipt. Reply with ONLY JSON: {"store":"","date":"YYYY-MM-DD or null","total":"0.00 or null","coca_cola_company_items":["exact line text of any Coca-Cola Company drink: Coca-Cola, Coke, Sprite, Fanta, Powerade, Dasani, smartwater, vitaminwater, Minute Maid, Fuze, Gold Peak, Thums Up, Limca"],"readable":true|false}`;

// ---------- DrinkNN engine ----------
function pickFile(accept='image/*',capture=null){return new Promise(res=>{const f=$('#file');f.accept=accept;if(capture)f.setAttribute('capture',capture);else f.removeAttribute('capture');f.onchange=e=>{res(e.target.files[0]||null);f.value=''};f.click()})}

// 1) The "psst": a short, sharp, broadband burst well above room noise.
async function decodeAudio(blob){const AC=window.AudioContext||window.webkitAudioContext;const ac=new AC();try{return await new Promise((ok,no)=>{blob.arrayBuffer().then(b=>ac.decodeAudioData(b,ok,no),no)})}finally{ac.close&&ac.close()}}
function detectPsst(buf){
 const sr=buf.sampleRate,n=buf.length,ch=buf.numberOfChannels,x=new Float32Array(n);
 for(let c=0;c<ch;c++){const d=buf.getChannelData(c);for(let i=0;i<n;i++)x[i]+=d[i]/ch}
 const N=Math.round(sr*0.02),H=Math.round(N/2),fr=[];
 for(let s=0;s+N<n;s+=H){let e=0,de=0,z=0;for(let i=s;i<s+N;i++){e+=x[i]*x[i];const d=i>s?x[i]-x[i-1]:0;de+=d*d;if(i>s&&(x[i]>=0)!==(x[i-1]>=0))z++}
  fr.push({t:s/sr,db:10*Math.log10(e/N+1e-12),hf:de/(e+1e-12),zcr:z/N})}
 if(fr.length<10)return{found:false,why:'Clip too short'};
 const sorted=fr.map(f=>f.db).sort((a,b)=>a-b),bg=sorted[Math.floor(sorted.length*.3)];
 let best=null;
 for(let i=3;i<fr.length;i++){const f=fr[i];
  if(f.db<bg+12||f.hf<0.8||f.zcr<0.18)continue;
  const before=Math.min(fr[i-3].db,fr[i-2].db);if(f.db-before<8)continue; // sharp onset
  let j=i;while(j+1<fr.length&&fr[j+1].db>bg+6&&fr[j+1].hf>0.5)j++;
  const dur=fr[j].t-f.t+0.02;if(dur<0.06||dur>1.6)continue;
  let peak=-1e9;for(let k=i;k<=j;k++)peak=Math.max(peak,fr[k].db);
  const sc=(peak-bg)+f.hf*4+(f.db-before);if(!best||sc>best.sc)best={sc,t:f.t,dur,rise:peak-bg,hf:f.hf}}
 if(!best)return{found:false,why:'No sharp “psst” found. Open it closer to the phone.',bg};
 return{found:true,...best,bg}}

// ---------- DrinkNN sound model (trained on ESC-50, 2,000 clips) ----------
// Features and model mirror the Python training code exactly (see paper, Sec. 9).
async function decodeAt(blob,sr){const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;const ac=new OAC(1,Math.max(1,sr),sr);
 const b=await blob.arrayBuffer();return await new Promise((ok,no)=>{const p=ac.decodeAudioData(b,ok,no);if(p&&p.catch)p.catch(no)})}
function monoOf(buf){const n=buf.length,ch=buf.numberOfChannels,x=new Float32Array(n);for(let c=0;c<ch;c++){const d=buf.getChannelData(c);for(let i=0;i<n;i++)x[i]+=d[i]/ch}return x}
function pct(a,q){const s=Float64Array.from(a).sort();if(!s.length)return 0;const i=(s.length-1)*q/100,lo=Math.floor(i),hi=Math.ceil(i);return s[lo]+(s[hi]-s[lo])*(i-lo)}
function frameFeats(x,sr){const N=Math.round(sr*0.02),H=Math.floor(N/2),K=Math.floor((x.length-N)/H),db=new Float64Array(K),hf=new Float64Array(K),z=new Float64Array(K),t=new Float64Array(K);
 for(let k=0;k<K;k++){const s=k*H;let e=0,de=0,zz=0;for(let i=s;i<s+N;i++){e+=x[i]*x[i];if(i>s){const d=x[i]-x[i-1];de+=d*d;if((x[i]<0)!==(x[i-1]<0))zz++}}db[k]=10*Math.log10(e/N+1e-12);hf[k]=de/(e+1e-12);z[k]=zz/N;t[k]=s/sr}
 return{db,hf,z,t}}
// Pressure-release detector (Algorithm 1). P = profile parameters.
function detectBurst(f,P){const{db,hf,z,t}=f,K=db.length;const live=[];for(const v of db)if(v>-80)live.push(v);
 let B=live.length>10?pct(live,30):-80;B=Math.max(B,-80);let best=null;
 for(let k=3;k<K;k++){if(db[k]<B+P.lev||hf[k]<P.hf||z[k]<P.zcr)continue;const o=db[k]-Math.min(db[k-3],db[k-2]);if(o<P.on)continue;
  let j=k;while(j+1<K&&db[j+1]>B+6&&hf[j+1]>0.5)j++;const d=t[j]-t[k]+0.02;if(d<P.dmin||d>P.dmax)continue;
  let R=-1e9;for(let i=k;i<=j;i++)R=Math.max(R,db[i]);R-=B;const s=R+4*hf[k]+o;if(!best||s>best.s)best={s,t:t[k],R,d}}
 return best?{found:true,...best,rise:best.R,bg:B}:{found:false,bg:B}}
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
 for(let len=2;len<=n;len<<=1){const a=-2*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a);for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let k=0;k<len/2;k++){const ur=re[i+k],ui=im[i+k],vr=re[i+k+len/2]*cr-im[i+k+len/2]*ci,vi=re[i+k+len/2]*ci+im[i+k+len/2]*cr;re[i+k]=ur+vr;im[i+k]=ui+vi;re[i+k+len/2]=ur-vr;im[i+k+len/2]=ui-vi;const nr=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=nr}}}}
let _fb=null;function melFB(sr,nfft=1024,n=40){if(_fb&&_fb.sr===sr)return _fb.fb;const h2m=f=>2595*Math.log10(1+f/700),m2h=m=>700*(10**(m/2595)-1),lo=h2m(50),hi=h2m(sr/2);
 const bins=[];for(let i=0;i<n+2;i++)bins.push(Math.floor((nfft+1)*m2h(lo+(hi-lo)*i/(n+1))/sr));const fb=[];
 for(let i=0;i<n;i++){const r=new Float64Array(nfft/2+1),a=bins[i],b=bins[i+1],c=bins[i+2];for(let k=a;k<b;k++)r[k]=(k-a)/Math.max(1,b-a);for(let k=b;k<c;k++)r[k]=(c-k)/Math.max(1,c-b);fb.push(r)}
 _fb={sr,fb};return fb}
function soundVector(x,sr){const Nf=1024,Hm=512,Km=Math.floor((x.length-Nf)/Hm),fb=melFB(sr),nb=fb.length,win=new Float64Array(Nf);for(let i=0;i<Nf;i++)win[i]=0.5-0.5*Math.cos(2*Math.PI*i/(Nf-1));
 const lm=[];const re=new Float64Array(Nf),im=new Float64Array(Nf);
 for(let m=0;m<Km;m++){for(let i=0;i<Nf;i++){re[i]=x[m*Hm+i]*win[i];im[i]=0}fft(re,im);const row=new Float64Array(nb);
  for(let b=0;b<nb;b++){const w=fb[b];let s=0;for(let k=0;k<=Nf/2;k++)if(w[k])s+=w[k]*(re[k]*re[k]+im[k]*im[k]);row[b]=Math.log(s+1e-10)}lm.push(row)}
 const mean=new Float64Array(nb),sd=new Float64Array(nb),mx=new Float64Array(nb).fill(-Infinity),dm=new Float64Array(nb),rowMax=[];
 for(const r of lm)for(let b=0;b<nb;b++){mean[b]+=r[b]/Km;mx[b]=Math.max(mx[b],r[b])}
 for(const r of lm)for(let b=0;b<nb;b++)sd[b]+=(r[b]-mean[b])**2/Km;for(let b=0;b<nb;b++)sd[b]=Math.sqrt(sd[b]);
 for(let m=1;m<Km;m++){let rm=0;for(let b=0;b<nb;b++){const d=Math.abs(lm[m][b]-lm[m-1][b]);dm[b]+=d/(Km-1);rm=Math.max(rm,d)}rowMax.push(rm)}
 const det=detectBurst(frameFeats(x,sr),PROFILES.can.dsp);const dv=det.found?[det.s,det.R,det.d]:[0,0,0];
 return[...mean,...sd,...mx,...dm,pct(rowMax,50),pct(rowMax,90),pct(rowMax,99),...dv]}
let SOUND=null;async function soundModel(){if(SOUND)return SOUND;try{SOUND=await (await fetch('models/sound_model.json')).json()}catch(e){SOUND=null}return SOUND}
function gbdt(M,v){let s=M.base;for(const tr of M.trees){let i=0;while(!tr[i][4]){const f=tr[i];const x=v[f[0]];i=Number.isNaN(x)?(f[6]?f[2]:f[3]):(x<=f[1]?f[2]:f[3])}s+=tr[i][5]}return 1/(1+Math.exp(-s))}
// Profiles: what the member is opening.
const PROFILES={
 can:{label:'Can',dsp:{lev:12,hf:0.8,zcr:0.18,on:8,dmin:0.06,dmax:1.6},model:true,wNoSound:35,wNoOpen:25,codeAt:'bottom of the can',
  sealed:'the can’s tab is flat and unopened',opened:'the can’s tab is lifted and the opening is visible',cue:'dark cola with foam poured into a clear glass',cnnPour:true},
 pet:{label:'Plastic bottle (fizzy)',dsp:{lev:10,hf:0.6,zcr:0.12,on:6,dmin:0.1,dmax:2.5},model:false,wNoSound:20,wNoOpen:30,codeAt:'neck or cap of the bottle',
  sealed:'the cap is on and the plastic tamper ring is still joined to the cap',opened:'the cap is off or the tamper ring has separated from the cap',cue:'drink poured into a clear glass, or the bottle level visibly lower',cnnPour:true},
 glass:{label:'Glass bottle',dsp:{lev:12,hf:0.7,zcr:0.15,on:8,dmin:0.03,dmax:1.0},model:false,wNoSound:25,wNoOpen:25,codeAt:'neck or label of the bottle',
  sealed:'the metal crown cap is on the bottle',opened:'the crown cap is off the bottle',cue:'drink poured into a clear glass',cnnPour:true},
 still:{label:'Still drink (water, juice)',dsp:null,model:false,wNoSound:0,wNoOpen:40,codeAt:'neck or cap of the bottle',
  sealed:'the cap is on and the tamper ring is still joined to the cap',opened:'the cap is off or the tamper ring has separated',cue:'drink poured into a glass, or the bottle level visibly lower',cnnPour:false},
 fountain:{label:'Fountain drink or cup',till:true}};

// 2) Still frames from the clip.
function grabFrames(blob,times){return new Promise(async(ok,no)=>{const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';v.src=URL.createObjectURL(blob);
 const fail=setTimeout(()=>no(new Error('video timeout')),15000);
 v.onerror=()=>{clearTimeout(fail);no(new Error('video'))};
 v.onloadeddata=async()=>{
  // recordings from MediaRecorder carry no duration until the browser seeks to the end
  if(!isFinite(v.duration)){await new Promise(r=>{const done=()=>{if(isFinite(v.duration)){v.removeEventListener('durationchange',done);r()}};v.addEventListener('durationchange',done);v.currentTime=1e7;setTimeout(r,3000)})}
  const D=isFinite(v.duration)?v.duration:0,out=[];
  for(const t0 of times(D)){const t=Math.max(0,Math.min(D-0.05,t0));await new Promise(r=>{v.onseeked=r;v.currentTime=t});
   const c=document.createElement('canvas'),k=Math.min(1,640/Math.max(v.videoWidth,v.videoHeight));c.width=Math.round(v.videoWidth*k);c.height=Math.round(v.videoHeight*k);c.getContext('2d').drawImage(v,0,0,c.width,c.height);out.push({t,c})}
  clearTimeout(fail);URL.revokeObjectURL(v.src);ok({D,frames:out})}})}
const canvasBlob=c=>new Promise(r=>c.toBlob(r,'image/jpeg',.85));

// 3) Our CNN (Teachable Machine export), run on the phone with TensorFlow.js.
const CNN={model:null,labels:null,tried:false};
async function loadTF(){for(let i=0;i<3&&!window.tf;i++){try{await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js')}catch(e){await new Promise(r=>setTimeout(r,800))}}if(!window.tf)throw new Error('TensorFlow.js didn’t load')}
// a model the user loaded (saved in this browser) wins; otherwise the built-in DrinkNN CNN loads on the first check
async function cnnRestore(builtin){if(CNN.model)return CNN.model;
 if(!CNN.tried){CNN.tried=true;try{const L=JSON.parse(localStorage.getItem('cce_cnn_labels')||'null');if(L){await loadTF();CNN.model=await tf.loadLayersModel('indexeddb://coke-cnn');CNN.labels=L}}catch(e){CNN.model=null}}
 if(!CNN.model&&builtin&&!CNN.triedBuiltin){CNN.triedBuiltin=true;try{await loadTF();const D='models/drinknn-cnn/',[meta,mj,b64]=await Promise.all([fetch(D+'metadata.json').then(r=>r.json()),fetch(D+'model.json').then(r=>r.json()),fetch(D+'weights.b64.txt').then(r=>r.text())]);const bin=Uint8Array.from(atob(b64.trim()),c=>c.charCodeAt(0));CNN.model=await tf.loadLayersModel(tf.io.fromMemory({modelTopology:mj.modelTopology,weightSpecs:mj.weightsManifest.flatMap(g=>g.weights),weightData:bin.buffer}));CNN.labels=meta.labels;CNN.builtin=true}catch(e){CNN.model=null;CNN.triedBuiltin=false}}
 return CNN.model}
async function cnnLoadFiles(files){
 await loadTF();let json,bin,meta;
 for(const f of files){if(/\.zip$/i.test(f.name)){if(!window.JSZip)await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');const z=await JSZip.loadAsync(f);
   for(const name of Object.keys(z.files)){const b=await z.files[name].async('blob');const ff=new File([b],name.split('/').pop());if(/model\.json$/.test(name))json=ff;else if(/\.bin$/.test(name))bin=ff;else if(/metadata\.json$/.test(name))meta=ff}}
  else if(/metadata\.json$/i.test(f.name))meta=f;else if(/\.json$/i.test(f.name))json=f;else if(/\.bin$/i.test(f.name))bin=f}
 if(!json||!bin)throw new Error('Need model.json and weights.bin (or the exported zip)');
 const m=await tf.loadLayersModel(tf.io.browserFiles([json,bin]));
 let labels=null;if(meta){try{labels=JSON.parse(await meta.text()).labels}catch(e){}}
 const nOut=m.outputs[0].shape[1];labels=labels&&labels.length===nOut?labels:Array.from({length:nOut},(_,i)=>'Class '+(i+1));
 CNN.model=m;CNN.labels=labels;CNN.tried=true;
 try{await m.save('indexeddb://coke-cnn');localStorage.setItem('cce_cnn_labels',JSON.stringify(labels))}catch(e){}
 return labels}
function cnnPredict(canvas){const m=CNN.model;const sz=m.inputs[0].shape[1]||224;
 return tf.tidy(()=>{let t=tf.browser.fromPixels(canvas);const h=t.shape[0],w=t.shape[1],s=Math.min(h,w);
  t=t.slice([Math.floor((h-s)/2),Math.floor((w-s)/2),0],[s,s,3]);t=tf.image.resizeBilinear(t,[sz,sz]).toFloat().div(127.5).sub(1).expandDims(0);
  const p=m.predict(t).dataSync();return CNN.labels.map((l,i)=>({l,p:p[i]})).sort((a,b)=>b.p-a.p)})}
const role=l=>/other/i.test(l)?'other':/(nothing|empty|no\s*pour)/i.test(l)?'nothing':/glass|pour/i.test(l)?'pour':/coke|coca/i.test(l)?'coke':'?';
const P=(preds,r)=>preds.filter(x=>role(x.l)===r).reduce((a,x)=>a+x.p,0);

// 4) Claude looks at the same frames when no CNN is loaded (or as a tie-breaker).
const framePromptFor=pr=>`These are 3 still frames from a short phone video of someone opening a drink, in time order: (1) start, (2) just after the opening sound, (3) the end.
The drink is a ${pr.label.toLowerCase()}. "Sealed" means ${pr.sealed}. "Opened" means ${pr.opened}.
Reply with ONLY JSON: {"coca_cola_company_brand":true|false,"sealed_in_frame1":true|false|null,"opened_by_frame2":true|false|null,"consumption_in_frame3":true|false,"looks_like_screen_or_replay":true|false,"note":"one short sentence"}
"consumption_in_frame3" means: ${pr.cue}. Coca-Cola Company brands include Coca-Cola, Coke Zero, Diet Coke, Sprite, Fanta, Dasani, smartwater, vitaminwater, Minute Maid, Powerade, Fuze, Gold Peak, Thums Up and Limca.`;
async function framesClaude(frames,pr){const s=CAP.sample;if(!s||!CAP.imgs||!S.aiOk)return null;const imgs=[];for(const f of frames)imgs.push(await canvasBlob(f.c));
 const r=await s(framePromptFor(pr),{images:imgs,modelTier:'default',cache:false});const t=r.text||'';return JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1))}

async function analyzePop(blob,status,pkg='can'){
 const pr=PROFILES[pkg]||PROFILES.can,SR=44100;
 const R={pkg,psst:{found:false,why:pr.dsp?'Couldn’t read the sound':'Not needed for this drink'},soundP:null,brand:null,opened:null,pour:null,engine:'',brandWhy:'Not checked',openWhy:'Not checked',pourWhy:'Not checked'};
 try{status('Listening for the opening…');let buf;try{buf=await decodeAt(blob,SR)}catch(e){buf=await decodeAudio(blob)}
  const x=monoOf(buf),sr=buf.sampleRate;
  if(pr.dsp){R.psst=detectBurst(frameFeats(x,sr),pr.dsp);if(!R.psst.found)R.psst.why='No sharp opening sound. Open it closer to the phone.'}
  if(pr.model&&sr===SR){const M=await soundModel();if(M){status('Running the DrinkNN sound model…');let xw=x;
    if(x.length>5.2*sr){const st=R.psst.found?Math.max(0,Math.floor((R.psst.t-2)*sr)):0;xw=x.subarray(st,Math.min(x.length,st+5*sr))}
    R.soundP=gbdt(M,soundVector(xw,sr))}}}catch(e){}
 let G=null;try{status('Pulling frames…');const tp=R.psst.found?R.psst.t:null;G=await grabFrames(blob,D=>[Math.min(0.25,D*.08),tp!=null?Math.min(tp+0.35,D-0.2):D*.45,D-0.12]);R.duration=G.D}catch(e){R.engine='Couldn’t read the video frames.';return R}
 status('Loading the DrinkNN model…');await cnnRestore(true);
 if(CNN.model){status('Running our CNN on your phone…');
  const p=G.frames.map(f=>cnnPredict(f.c));R.cnn=p;
  const coke=Math.max(P(p[0],'coke'),P(p[1],'coke')),other=Math.max(P(p[0],'other'),P(p[1],'other')),pour=P(p[2],'pour');
  R.brand=coke>.6&&coke>other;R.brandWhy=`CNN: ${Math.round(coke*100)}% Coca-Cola, ${Math.round(other*100)}% other drink`;
  if(pr.cnnPour&&CNN.labels.some(l=>role(l)==='pour')){R.pour=pour>.6;R.pourWhy=`CNN: ${Math.round(pour*100)}% drink poured in glass`}
  R.engine='Checked on your phone by the DrinkNN CNN.'}
 status('Asking Claude about the frames…');
 let C=null;try{C=await framesClaude(G.frames,pr)}catch(e){}
 if(C){R.claude=C;R.opened=C.sealed_in_frame1!==false&&C.opened_by_frame2===true;R.openWhy=C.note||'';R.replay=!!C.looks_like_screen_or_replay;
  if(R.brand===null){R.brand=!!C.coca_cola_company_brand;R.brandWhy='Claude: '+(C.coca_cola_company_brand?'Coca-Cola Company drink':'no Coca-Cola Company drink seen')}
  if(R.pour===null){R.pour=!!C.consumption_in_frame3;R.pourWhy='Claude: '+(R.pour?'drink poured or level lower':'no pour seen')}
  R.engine=(R.engine?R.engine+' ':'')+'Claude checked the sealed-to-open change.'}
 else if(!CNN.model)R.engine='Load your team’s CNN in the Me tab, or allow AI checks, to check the frames.';
 return R}

// 5) The code on the can: best-before, plant, line, time.
const MONS={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
function parseLot(text){
 const T=(text||'').toUpperCase().replace(/[|]/g,'I').replace(/\s+/g,' ');let d=null,m;
 if((m=T.match(/(\d{1,2})\s?(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\s?(\d{2,4})/)))d=new Date(+(m[3].length===2?'20'+m[3]:m[3]),MONS[m[2].toLowerCase()]-1,+m[1]);
 else if((m=T.match(/\b(\d{2})[\/.\-]?(\d{2})[\/.\-]?(\d{2,4})\b/))){const y=+(m[3].length===2?'20'+m[3]:m[3]);d=new Date(y,+m[2]-1,+m[1])}
 const T2=T.replace(m?m[0]:'','').replace(/\bBB\b|\bBEST\b|\bBEFORE\b|\bEXP\b/g,' ');const tm=T2.match(/\b([01]\d|2[0-3])[:.]([0-5]\d)\b/),pl=T2.match(/\b([A-Z]{1,3})\s?(\d{1,2})\b/);
 if(!d||isNaN(d))return{ok:false,why:'No best-before date found',raw:T.slice(0,80)};
 const days=(d-Date.now())/864e5;
 const key=[d.toISOString().slice(0,10),pl?pl[1]+pl[2]:'',tm?tm[1]+tm[2]:''].join('_');
 return{ok:true,bb:d,days,plant:pl?pl[1]+pl[2]:null,time:tm?tm[1]+':'+tm[2]:null,key,label:`Best before ${d.toLocaleDateString('en-CA')}${pl?', plant/line '+pl[1]+pl[2]:''}${tm?', made at '+tm[1]+':'+tm[2]:''}`}}

// 6) Device fingerprint (one account per phone).
async function deviceId(){let r;try{r=localStorage.getItem('cce_dev');if(!r){r=crypto.getRandomValues(new Uint32Array(4)).join('-');localStorage.setItem('cce_dev',r)}}catch(e){r='nostore'}
 const s=[r,navigator.userAgent,screen.width+'x'+screen.height,Intl.DateTimeFormat().resolvedOptions().timeZone].join('|');
 const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(b)].slice(0,8).map(x=>x.toString(16).padStart(2,'0')).join('')}

// 7) Risk score: every signal adds risk; decision by threshold.
async function scoreCheck(F){
 const f=[],add=(why,pts)=>f.push([why,pts]);const R=F.pop||{psst:{}};const L=F.lot||{ok:false};
 const PR=PROFILES[R.pkg||'can']||PROFILES.can;
 if(PR.wNoSound>0){const heard=R.psst.found||(R.soundP!=null&&R.soundP>=0.5);
  if(!heard)add('No opening sound',PR.wNoSound);
  else if(PR.model&&R.soundP!=null&&R.soundP<0.2)add('Sound doesn’t match a can opening',10);
  else if(R.psst.found&&R.psst.rise<16)add('Weak opening sound',10)}
 if(R.brand===false)add('Not a Coca-Cola product',35);else if(R.brand===null)add('Brand not checked',10);
 if(R.opened===false)add('Not seen going from sealed to open',PR.wNoOpen);
 if(R.pour===false)add('No cola poured (empty can?)',25);else if(R.pour===null)add('Pour not checked',8);
 if(R.replay)add('Looks like a screen or replay',40);
 if(R.duration&&(R.duration<1||R.duration>20))add('Unusual clip length',10);
 if(!L.ok)add('Can code not read',12);else{if(L.days<0)add('Best-before date has passed',30);if(L.days>420)add('Best-before date too far out',15)}
 const dev=F.demo?null:await deviceId();F.device=dev;let lotClaims=0,devAccounts=0,mine24=0;
 {const sig=F.demo?null:await fraudSignals(L.ok?L.key:null,dev);if(sig){lotClaims=sig.lotClaims||0;devAccounts=sig.devAccounts||1;mine24=sig.mine24||0;if(sig.lotMine)add('You already used this can',45)}}
 if(lotClaims>=8)add(`Same can code claimed by ${lotClaims} accounts`,25);
 if(devAccounts>1)add(`${devAccounts} accounts on this phone`,30);
 if(mine24>=3)add('Many check-ins today',15);
 if(F.ai&&F.ai.verdict==='fail')add('Photo didn’t match the Experience',30);else if(F.ai&&F.ai.verdict==='review')add('Photo needs review',8);
 const score=Math.min(100,f.reduce((a,x)=>a+x[1],0));const decision=score>=60?'reject':score>=30?'review':'approve';
 const V={score,decision,factors:f.sort((a,b)=>b[1]-a[1])};
 if(!F.demo&&CAP.db&&CAP.me){CAP.db.collection('checks').add({uid:CAP.me,device:dev,ts:Date.now(),week:S.week,place:F.p.name,score,decision,flags:f.map(x=>x[0]).slice(0,8),
   pkg:R.pkg||'can',soundP:R.soundP==null?null:Math.round(R.soundP*100)/100,psst:R.psst.found?Math.round(R.psst.rise):0,brand:R.brand,pour:R.pour,opened:R.opened,lot:L.ok?L.key:null,cnn:!!CNN.model}).catch(()=>{})}
 return V}

// ---------- fraud console ----------
const FR={checks:[],status:'loading',sub:false};
// Sample checks for the console until real ones arrive (and in demo mode). Every one is marked sample:true.
const FRAUD_SAMPLE=(()=>{
 const places=['Laurier Brick','UW Plaza','Waterloo Park','Uptown Square','Columbia Lake','Conestoga Mall','King & Univ.','Kitchener Market'];
 const now=Date.now(),out=[];let seed=7;const rnd=()=>(seed=(seed*9301+49297)%233280)/233280;
 for(let i=0;i<60;i++){
  let uid='s'+(i%41),device='d'+String(i*7919%100003).padStart(6,'0'),lot=i%9===0?null:'L'+(1000+i*37%900),flags=[],score=Math.round(rnd()*24);
  let media=null;if(i%11===3){media='m81f2c';uid='s'+(90+i)}            // the same photo sent from several accounts
  if(i%10===6){lot='L4421';uid='s'+(60+i)}                              // same can code across accounts
  if(rnd()<.18){flags.push('No opening sound');score+=18}
  if(rnd()<.12){flags.push('Brand not confirmed');score+=15}
  if(media){flags.push('Same photo as another account');score+=35}
  if(lot==='L4421'){flags.push('Can code used by other accounts');score+=35}
  if(rnd()<.07){flags.push('Burst of checks in 24 h');score+=25}
  score=Math.min(97,score);
  out.push({id:'sample-'+i,uid,device,lot,media,flags,score,decision:score>=60?'reject':score>=30?'review':'approve',place:places[i%places.length],
   ts:now-Math.round(i*72*60*1000*(.6+rnd())),psst:rnd()<.8?Math.round(8+rnd()*14):0,cnn:rnd()<.7,sample:true})}
 return out})();
function subscribeFraud(){if(FR.sub||!CAP.db)return;FR.sub=true;CAP.db.collection('checks').orderBy('ts','desc').limit(300).onSnapshot(s=>{FR.checks=s.docs.map(d=>({id:d.id,...d.data()}));FR.status='ok';renderFraud()},()=>{FR.status='err';renderFraud()})}
async function renderFraud(){
 const pg=$('#pg-fraud');if(!pg||!pg.classList.contains('show'))return;
 const sample=!FR.checks.length,C=sample?FRAUD_SAMPLE:FR.checks,n=C.length,by=k=>C.filter(c=>c.decision===k).length;
 const bins=Array.from({length:10},(_,i)=>C.filter(c=>Math.min(9,Math.floor((+c.score||0)/10))===i).length),mx=Math.max(1,...bins);
 const dev={},lot={},media={};for(const c of C){(dev[c.device]=dev[c.device]||new Set()).add(c.uid);if(c.lot)(lot[c.lot]=lot[c.lot]||new Set()).add(c.uid);if(c.media)(media[c.media]=media[c.media]||new Set()).add(c.uid)}
 const rings=[...Object.entries(media).filter(([k,v])=>v.size>1).map(([k,v])=>['Same photo','sent by '+v.size+' accounts']),...Object.entries(dev).filter(([k,v])=>v.size>1).map(([k,v])=>['Phone '+k.slice(0,6),v.size+' accounts on one phone']),...Object.entries(lot).filter(([k,v])=>v.size>=5).map(([k,v])=>['Can code '+k,v.size+' accounts, same can code'])];
 const flagCount={};for(const c of C)for(const fl of (c.flags||[]))flagCount[fl]=(flagCount[fl]||0)+1;
 const topFlags=Object.entries(flagCount).sort((a,b)=>b[1]-a[1]).slice(0,6);
 const canAct=sample||(CAP.user&&CAP.user.canEdit?await CAP.user.canEdit().catch(()=>false):false);
 const queue=C.filter(c=>c.decision==='review').slice(0,12);
 pg.innerHTML=`<header class="ph"><div class="row"><h2 style="flex:1">Fraud console</h2><button class="btn sm ghost" id="frX">Close</button></div><p>${sample?'Sample data until the first real checks arrive':'Live from every DrinkNN check'}</p></header>
 <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:12px">${[['Checks',n],['Approved',n?Math.round(by('approve')/n*100)+'%':'–'],['In review',by('review')],['Rejected',by('reject')]].map(k=>`<div class="card" style="margin:0"><small style="color:var(--mute)">${k[0]}</small><div class="big" style="font-size:30px">${esc(k[1])}</div></div>`).join('')}</div>
 <div class="card"><b>Risk scores</b><div style="display:flex;align-items:flex-end;gap:4px;height:90px;margin-top:10px">${bins.map((b,i)=>`<div title="${i*10}-${i*10+9}: ${b}" style="flex:1;height:${Math.max(3,b/mx*100)}%;background:${i>=6?'#E84B4B':i>=3?'#E8A21B':'#2BB673'};border-radius:4px 4px 0 0"></div>`).join('')}</div><div style="display:flex;justify-content:space-between;font-size:12px;color:var(--mute);margin-top:4px"><span>0 safe</span><span>review 30</span><span>reject 60</span><span>100</span></div></div>
 <div class="card"><b>Possible fraud rings</b>${rings.length?rings.map(r=>`<div class="rw"><b>${esc(r[0])}</b><span class="cost" style="color:#A80014">${esc(r[1])}</span></div>`).join(''):'<div class="rw"><span style="color:var(--mute)">None found</span></div>'}</div>
 <div class="card"><b>Top reasons</b>${topFlags.length?topFlags.map(t=>`<div class="rw"><span>${esc(t[0])}</span><span class="cost">${t[1]}</span></div>`).join(''):'<div class="rw"><span style="color:var(--mute)">No flags yet</span></div>'}</div>
 <div class="card"><b>Review queue</b>${queue.length?queue.map(c=>`<div class="rw" style="flex-wrap:wrap"><div style="flex:1;min-width:150px"><b>${esc(c.place||'Check-in')}: ${esc(c.score)}</b><small>${esc((c.flags||[]).slice(0,2).join(', '))}${c.sample?' (sample)':''}</small></div>${canAct?`<button class="btn sm" data-ok="${esc(c.id)}">Approve</button><button class="btn sm ghost" data-no="${esc(c.id)}">Reject</button>`:''}</div>`).join(''):'<div class="rw"><span style="color:var(--mute)">Empty</span></div>'}${canAct?'':'<small style="color:var(--mute)">Only editors can approve or reject.</small>'}</div>
 <div class="card"><b>Latest checks</b>${C.slice(0,15).map(c=>`<div class="rw"><span style="width:34px;font:700 15px var(--f);color:${c.decision==='approve'?'#1F8A4C':c.decision==='review'?'#B27300':'#A80014'}">${esc(c.score)}</span><div style="flex:1"><b>${esc(c.place||'')}</b><small>${esc(ago(+c.ts||0))}, psst ${c.psst?'+'+esc(c.psst)+' dB':'none'}, ${c.cnn?'CNN':'AI'}${c.sample?' (sample)':''}</small></div></div>`).join('')}</div>`;
 $('#frX').onclick=()=>tab('me');
 pg.querySelectorAll('[data-ok],[data-no]').forEach(b=>b.onclick=()=>{const id=b.dataset.ok||b.dataset.no;
  if(sample){const c=FRAUD_SAMPLE.find(x=>x.id===id);if(c){c.decision=b.dataset.ok?'approve':'reject';toast(b.dataset.ok?'Approved (sample)':'Rejected (sample)');renderFraud()}return}
  CAP.db.doc('checks/'+id).update({decision:b.dataset.ok?'approve':'reject',reviewed:Date.now()}).catch(()=>toast('Couldn’t update'))})}

// ---------- check-in flow ----------
let F=null;
const drinkNNDemo = new URLSearchParams(location.search).get('demo') === 'drinknn';
function openDrinkNNDemo() { openOpeningCheck(true); }

// DrinkNN (optional bonus): a short live video of you enjoying a Coca-Cola. No package or seal steps.
function openOpeningCheck(demo = false) {
  wakeVerify();
  F = { opening: true, demo, pkg: 'still' };
  $('#flow').classList.add('show');
  $('#flow').classList.add('opening');
  showOpeningSetup(F);
  $('#flowX').focus();
}

function showOpeningSetup(check) {
  $('#flowT').textContent = check.demo ? 'DrinkNN practice' : 'Enjoy a Coke';
  $('#dots').replaceChildren();
  view(`<div class="opening-setup">
    <h2>Film yourself enjoying a Coke</h2>
    <p>A few seconds is enough: keep your drink in view and take a sip when we say so.</p>
    <p class="note">${check.demo
      ? 'Try the live camera feedback. This practice video stays on your phone.'
      : 'Optional bonus. Your short video is sent to our verification service, which checks for a sip of a Coca-Cola. It is never posted.'}</p>
  </div>`);
  acts('<button class="btn" id="openingStart">Start the video</button>');
  const start = $('#openingStart');
  start.disabled = !canLive();
  if (start.disabled) {
    acts('<p class="note">Open this app over HTTPS on a phone with camera and microphone access.</p>');
    return;
  }
  start.onclick = () => runOpeningCheck(check);
}

async function runOpeningCheck(check) {
  const start = $('#openingStart');
  if (start.disabled) return;
  start.disabled = true;
  try {
    if (!check.demo) {
      if (!CAP.fn || !CAP.me) throw new Error('Connect to Firebase and sign in to earn points.');
      if (!CAP.user?.verified?.()) throw new Error('Sign in from Me → Account before earning points.');
      const { data } = await CAP.fn('startOpening')({});
      check.session = data.id;
    }
    if (F !== check) return;
    const clip = await liveCheck(check);
    if (F !== check) return;
    if (!clip) { showOpeningSetup(check); return; }
    if (check.demo) {
      const { sealedAt } = check.liveSeq;
      showOpeningResult(check, {
        title: 'Practice video done',
        detail: (sealedAt == null ? 'The camera didn’t spot a Coca-Cola. Keep your drink in view.' : 'Coca-Cola spotted.') +
          ' In the real app, the server checks the video before any points are given.'
      });
      return;
    }
    check.clip = clip;
    await submitOpeningCheck(check);
  } catch (error) {
    if (F === check) showOpeningResult(check, { title: 'Couldn’t complete the check', detail: error.message });
  }
}

// The fast check (Vercel API + vision model) first; if the provider is unavailable, the verification models backend.
async function withFallback(fast, models) {
  try { return await fast(); }
  catch (error) {
    if (!window.CCE_FALLBACK_API || !/unavailable/.test(String(error?.code))) throw error;
    console.warn('Fast check unavailable, using the verification models:', error.message);
    return { data: await models() };
  }
}

// Still JPEG frames (base64), evenly spaced through a recorded clip. The vision check reads images, not video.
async function clipFrames(blob, count) {
  const url = URL.createObjectURL(blob), video = document.createElement('video');
  video.muted = true; video.playsInline = true; video.preload = 'auto'; video.src = url;
  const once = (event) => new Promise((ok, no) => { video.addEventListener(event, ok, { once: true }); video.addEventListener('error', () => no(new Error('Could not read the recording.')), { once: true }); });
  try {
    await once('loadedmetadata');
    if (!isFinite(video.duration)) { video.currentTime = 1e6; await once('seeked'); }  // MediaRecorder webm reports no duration until seeked
    const duration = isFinite(video.duration) && video.duration > 0 ? video.duration : 4;
    const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale); canvas.height = Math.round(video.videoHeight * scale);
    const frames = [];
    for (let i = 0; i < count; i++) {
      video.currentTime = duration * (i + 0.5) / count;
      await once('seeked');
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
      frames.push(canvas.toDataURL('image/jpeg', 0.8).split(',')[1]);
    }
    return frames;
  } finally { URL.revokeObjectURL(url); }
}

// Verification models backend (FirstNN / DrinkNN / FraudNN). Plan 09 flow: upload -> PUT -> finalize -> poll.
// The server decides and credits points; the app only shows the authoritative result.
async function verifyWithModels(kind, blob, week, onState = () => {}) {
  const base = String(window.CCE_VERIFY_API || window.CCE_FALLBACK_API).replace(/\/$/, '');
  const token = await firebase.auth().currentUser.getIdToken();
  const call = async (path, init = {}) => {
    const response = await fetch(base + path, { ...init, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...(init.headers || {}) } });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.detail || 'Verification is unavailable. Try again.');
    return body;
  };
  const mime = (blob.type || 'video/webm').split(';')[0];
  onState('Uploading…');
  const up = await call('/v1/uploads', { method: 'POST', body: JSON.stringify({ kind, mime, size: blob.size, challenge_id: week }) });
  const put = await fetch(base + up.upload_url, { method: 'PUT', headers: { 'X-Upload-Token': up.upload_token, 'Content-Type': mime }, body: blob });
  if (!put.ok) throw new Error('Upload failed. Try again.');
  await call(`/v1/submissions/${up.submission_id}/finalize`, { method: 'POST' });
  onState(kind === 'first' ? 'Checking your First…' : 'Checking your video…');
  let status, wait = 1200;
  for (const started = Date.now(); Date.now() - started < 120000; wait = Math.min(wait * 1.5, 5000)) {
    await new Promise(r => setTimeout(r, wait));
    status = await call(`/v1/submissions/${up.submission_id}`);
    if (['awarded', 'decided', 'review', 'error'].includes(status.state)) break;
  }
  if (!status || status.state === 'error') throw new Error('We couldn’t finish checking that. Try again.');
  const reason = (status.reasons || [])[0] || '';
  const accepted = status.decision === 'accept';
  return kind === 'first'
    ? { accepted, reason: status.state === 'review' ? 'A person will take a quick look and we’ll update your Passport.' : reason, points: status.awarded_points || 0, saved: false }
    : { awarded: status.awarded_points || 0, reason: status.state === 'review' ? 'A person will take a quick look at this one.' : reason };
}

async function submitOpeningCheck(check) {
  $('#flowT').textContent = 'Checking your video';
  view('<p class="note" role="status">Checking your video…</p>');
  acts('');
  const clip = check.clip;
  try {
    const viaModels = () => verifyWithModels('drink', clip, null, text => { const s = $('#view .note'); if (s) s.textContent = text; });
    const { data } = window.CCE_VERIFY_API
      ? { data: await viaModels() }
      : await withFallback(async () => {
        const frames = (await clipFrames(clip, 6).catch(() => [])).filter(f => f.length > 256);
        if (frames.length < 2) { const e = new Error('Recording too short for the fast check.'); e.code = 'functions/unavailable'; throw e; }
        return CAP.fn('verifyOpening')({ id: check.session, frames });
      }, viaModels);
    if (F !== check) return;
    check.clip = null;
    showOpeningResult(check, {
      title: data.awarded > 0 ? `+${data.awarded} points` : 'We couldn’t verify that one',
      detail: data.awarded > 0
        ? 'Nice. Your bonus is in.'
        : (data.reason || 'Keep your Coca-Cola in view and take a sip on camera, all in one go.')
    });
  } catch (error) {
    if (F !== check) return;
    const retry = ['functions/unavailable', 'functions/deadline-exceeded', 'functions/aborted'].includes(error.code);
    showOpeningResult(check, { title: 'Verification interrupted', detail: error.message, retry });
  }
}

function showOpeningResult(check, { title, detail, retry = false }) {
  $('#flowT').textContent = check.demo ? 'DrinkNN practice' : 'Opening result';
  view(`<div style="padding:18px;text-align:center" role="status"><b style="font:700 24px var(--f)">${esc(title)}</b><p>${esc(detail)}</p></div>`);
  acts(`<button class="btn" id="openingAgain">${retry ? 'Retry verification' : 'Record again'}</button><button class="btn ghost" id="openingDone">Done</button>`);
  $('#openingAgain').onclick = retry ? () => submitOpeningCheck(check) : () => openOpeningCheck(check.demo);
  $('#openingDone').onclick = () => $('#flowX').click();
}


// ---------- DrinkNN live: the camera and microphone are analysed while you film ----------
const LIVE={stop:null};
const canLive=()=>!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&window.MediaRecorder);
async function liveCheck(me){
 const pk=me.pkg||'can',pr=PROFILES[pk]||PROFILES.still,thing={can:'can',pet:'bottle',glass:'bottle',still:'bottle'}[pk]||'can';
 let stream;
 try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:me.opening?'user':'environment'},width:{ideal:me.opening?640:1280},height:{ideal:me.opening?480:720}},audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}})}
 catch(e){toast(e&&e.name==='NotAllowedError'?'Camera and microphone are blocked. Allow them in your browser, or choose a video':'The camera can’t open here. Choose a video instead');return null}
 if(F!==me){stream.getTracks().forEach(t=>t.stop());return null}
 $('#flowT').textContent='DrinkNN live';
 view(`<video id="lv" autoplay playsinline muted></video><div class="live">
  <div class="lv-top"><span class="lv-rec"><i></i><b id="lvT">0.0 s</b></span><span class="sp"></span><span class="lv-chip" id="lvC">${CNN.model?'Coca-Cola: looking':'Loading model'}</span><span class="lv-chip" id="lvA">${pr.dsp?'Listening':'No sound needed'}</span></div>
  <div class="lv-bar"><i id="lvP"></i></div><span class="sp"></span>
  <div class="lv-say" id="lvS">${me.opening?'Hold your Coke in view':'Hold the sealed '+thing+' in frame'}</div>
  <div class="lv-steps">${me.opening?'<span id="ls0" class="on">In view</span><span id="ls1">Sip</span><span id="ls2">Done</span>':'<span id="ls0" class="on">Sealed</span><span id="ls1">Open</span><span id="ls2">Pour</span>'}</div></div>`);
 acts('<button class="btn" id="a1">Done</button><button class="btn ghost" id="a2">Cancel</button>');
 const v=$('#lv');v.srcObject=stream;try{await v.play()}catch(e){}
 const mime=['video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t))||'';
 let rec;
 try {
  rec=new MediaRecorder(stream,{...(mime?{mimeType:mime}:{}),...(me.opening?{videoBitsPerSecond:900_000}:{})});
  rec.start(250);
 } catch(error) {
  stream.getTracks().forEach(track=>track.stop());
  throw error;
 }
 const chunks=[];
 rec.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
 const AC=window.AudioContext||window.webkitAudioContext;let ac;try{ac=new AC({sampleRate:44100})}catch(e){ac=new AC()}
 const src=ac.createMediaStreamSource(stream),tap=ac.createScriptProcessor(2048,1,1),bufs=[];let n=0;
 tap.onaudioprocess=e=>{const d=e.inputBuffer.getChannelData(0);bufs.push(new Float32Array(d));n+=d.length};
 src.connect(tap);tap.connect(ac.destination);
 cnnRestore(true).then(()=>{if(!done)$('#lvC').textContent=CNN.model?'Coca-Cola: looking':'No model'});
 const cv=document.createElement('canvas');cv.width=224;cv.height=224;const g2=cv.getContext('2d');
 const MAX=me.opening?12:pr.dsp?7:6,MIN=3,t0=performance.now();let heard=null,hits=0,stage=0,stageAt=0,done=false,lastCnn=0,raf=0,iv=0,sealedAt=null;
 const setStage=(k,say)=>{if(k<=stage)return;stage=k;stageAt=performance.now();for(let i=0;i<3;i++)$('#ls'+i).className=i<k?'ok':i===k?'on':'';$('#lvS').textContent=say;if(navigator.vibrate)navigator.vibrate(30)};
 return await new Promise(res=>{
  const finish=async ok=>{if(done)return;done=true;LIVE.stop=null;cancelAnimationFrame(raf);clearInterval(iv);
   try{tap.disconnect();src.disconnect();ac.close()}catch(e){}
   await new Promise(r=>{rec.onstop=r;try{rec.state!=='inactive'?rec.stop():r()}catch(e){r()}});stream.getTracks().forEach(t=>t.stop());
   me.liveSeq={sealedAt,heardAt:heard?heard.t:null};
   res(ok&&chunks.length?new Blob(chunks,{type:rec.mimeType||mime||'video/webm'}):null)};
  LIVE.stop=()=>finish(false);
  $('#a1').onclick=()=>finish(true);$('#a2').onclick=()=>finish(false);
  const loop=now=>{if(done)return;if(F!==me){finish(false);return}
   const el=(now-t0)/1000;$('#lvT').textContent=el.toFixed(1)+' s';$('#lvP').style.width=Math.min(100,el/MAX*100)+'%';
   if(CNN.model&&now-lastCnn>250&&v.videoWidth){lastCnn=now;const s=Math.min(v.videoWidth,v.videoHeight);
    g2.drawImage(v,(v.videoWidth-s)/2,(v.videoHeight-s)/2,s,s,0,0,224,224);
    const coke=P(cnnPredict(cv),'coke');if(coke>.6){hits++;if(hits===2&&sealedAt==null)sealedAt=el}const c=$('#lvC');c.textContent='Coca-Cola '+Math.round(coke*100)+'%';c.classList.toggle('ok',coke>.6)}
   if(stage===0&&(hits>=2||(me.opening?el>2.5:!CNN.model&&el>1.5)))setStage(1,me.opening?'Take a sip now':pr.dsp?`Open it now. We’re listening for the ${pk==='can'?'psst':pk==='glass'?'pop':'hiss'}`:'Open it now');
   if(stage===1&&(me.opening?now-stageAt>3000:(heard||(!pr.dsp&&now-stageAt>1500))))setStage(2,me.opening?'Lower it. Nearly done':pk==='still'?'Pour some or take a sip':'Pour some into a glass');
   if(el>=MAX||(stage===2&&el>=MIN&&now-stageAt>2000)){finish(true);return}
   raf=requestAnimationFrame(loop)};
  raf=requestAnimationFrame(loop);
  iv=setInterval(()=>{if(done||heard||!pr.dsp||n<ac.sampleRate*.4)return;
   const x=new Float32Array(n);let o=0;for(const b of bufs){x.set(b,o);o+=b.length}
   const b=detectBurst(frameFeats(x,ac.sampleRate),pr.dsp);
   if(b.found){heard=b;const a=$('#lvA');a.textContent=(pk==='can'?'Psst':'Opening')+' heard';a.classList.add('ok');if(stage===0)setStage(1,'');}},300)})}

function imageBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(new Error('Could not read this photo.'));
    reader.readAsDataURL(blob);
  });
}

function setAccountGate(locked) {
  const gate = $('#onb');
  gate.style.display = locked ? 'flex' : 'none';
  for (const view of scr.children) if (view !== gate && view.id !== 'toast') view.inert = locked;
}

function showAccountGate(message) {
  setAccountGate(true);
  const gate = $('#onb');
  if (!CAP.user) {
    gate.innerHTML = '<section class="account-panel"><h1>Coca-Cola Experiences</h1><p role="status">' + esc(message) + '</p><button class="btn" id="accountRetry">Try again</button><a href="about.html">How it works</a></section>';
    $('#accountRetry').onclick = () => location.reload();
    return;
  }
  const intro = `<strong class="account-brand">Coca-Cola Experiences</strong><h1>Your house. Your Firsts. A trip home.</h1><p>Create an account with your email, then join your roommates as a house.</p>`;
  const pitch = `<div class="account-info"><strong>How it works</strong><p>A new Canadian First unlocks every Monday. Do it with your house, buy a Coca-Cola, and earn points toward rewards and a draw for a trip home to India.</p><a href="about.html">See how it works</a></div>`;
  gate.innerHTML = `<section class="account-panel">${intro}
    <form id="startAccount">
      <label for="signupEmail">Email</label>
      <input id="signupEmail" type="email" required autocomplete="email">
      <label for="signupPassword">Password</label>
      <input id="signupPassword" type="password" required minlength="6" autocomplete="new-password">
      <button type="submit" class="btn" value="register">Create account</button>
      <button type="submit" class="btn ghost" value="signin">Sign in</button>
      <p id="startAccountStatus" role="status"></p>
    </form>
    ${pitch}</section>`;
  FX.stagger(gate.querySelector('.account-panel').children, { y: 24, gap: .07, delay: .1 });
  $('#startAccount').onsubmit = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const buttons = [...form.querySelectorAll('button')];
    buttons.forEach(button => button.disabled = true);
    const status = $('#startAccountStatus');
    status.textContent = 'Connecting…';
    try {
      await CAP.user.emailAccount($('#signupEmail').value.trim(), $('#signupPassword').value, event.submitter?.value !== 'signin');
      location.reload();
    } catch (error) {
      status.textContent = error.message;
      buttons.forEach(button => button.disabled = false);
    }
  };
}

function openAccount() {
  if (!CAP.user?.emailAccount) { toast('Firebase account setup is unavailable.'); return; }
  sheet(`<h3 id="shT">Your account</h3><form id="accountForm">
    <label>Email <input id="accountEmail" type="email" required autocomplete="email" style="width:100%"></label>
    <label>Password <input id="accountPassword" type="password" required minlength="8" autocomplete="current-password" style="width:100%"></label>
    <button class="btn" type="submit" value="signin">Sign in</button>
    <button class="btn ghost" type="submit" value="register">Create account</button>
    <button class="btn ghost" type="button" id="accountSignOut">Sign out</button>
    <p role="status" id="accountStatus"></p></form>`);
  const form = $('#accountForm');
  const status = $('#accountStatus');
  form.onsubmit = async event => {
    event.preventDefault();
    const button = event.submitter;
    button.disabled = true;
    status.textContent = 'Connecting…';
    try {
      await CAP.user.emailAccount($('#accountEmail').value.trim(), $('#accountPassword').value, button.value === 'register');
      location.reload();
    } catch (error) {
      status.textContent = error.message;
      button.disabled = false;
    }
  };
  $('#accountSignOut').onclick = async () => {
    try { await CAP.user.signOut(); location.reload(); } catch(error) { status.textContent=error.message; }
  };
}

// Weekly First: a live selfie taken in the app, verified on the server (FirstNN when CCE_VERIFY_API is set, else Gemini).
// Live capture (not the photo library) keeps people from submitting saved or downloaded pictures.
const SELFIE = { stream: null };
function stopSelfieCamera() {
  if (SELFIE.stream) SELFIE.stream.getTracks().forEach(track => track.stop());
  SELFIE.stream = null;
}

// Any First can be done at any time. Doing it in its own (featured) week doubles the points.
const expectedPoints = week => pointsForWeek(week) * (week === CAP.activeWeek ? 2 : 1);
function openWeeklySubmission(week = CAP.activeWeek) {
  wakeVerify();
  if (typeof week !== 'number') week = CAP.activeWeek;
  if (!week) { toast('Pick a First from your Passport.'); tab('passport'); return; }
  if (!CAP.user?.verified?.()) { toast('Sign in from Me → Account before submitting.'); return; }
  if (CAP.stamps?.has(week)) { toast('Week ' + week + ' is already stamped.'); return; }
  const check = { week, facing: 'user', photo: null, keep: S.keepMem !== false };
  F = check;
  $('#flow').classList.add('show');
  $('#flowT').textContent = firstForWeek(check.week);
  $('#dots').replaceChildren();
  showSelfieIntro(check);
  $('#flowX').focus();
}

function showSelfieIntro(check) {
  const featured = check.week === CAP.activeWeek;
  view(`<div style="padding:18px;width:100%"><b style="font:700 22px var(--f)">Take a selfie doing it</b>
    <p>Show yourself and the First in one shot: ${esc(evidenceForWeek(check.week))}.</p>
    <p><b>+${expectedPoints(check.week)} pts</b> ${featured ? '(2× because it’s this week’s First)' : '· do it in its own week next time for 2×'}. Streak and house bonuses are added on top.</p>
    <p class="note">Your photo is sent to our verification service, which checks it shows you doing the First. Screenshots and saved pictures are rejected.</p>
    <label class="row" style="gap:10px;margin-top:14px"><input type="checkbox" id="selfieKeep" ${check.keep ? 'checked' : ''}> <span>Save it to my Memories for my year recap. Only you can see it.</span></label></div>`);
  $('#selfieKeep').onchange = event => { check.keep = event.target.checked; S.keepMem = check.keep; save(); };
  acts('<button class="btn" id="selfieOpen">Open camera</button>');
  $('#selfieOpen').onclick = () => startSelfieCamera(check);
}

async function startSelfieCamera(check) {
  stopSelfieCamera();
  if (!navigator.mediaDevices?.getUserMedia) {
    // Fallback for webviews without getUserMedia: the capture attribute opens the camera directly.
    const file = await pickFile('image/*', check.facing);
    if (file && F === check) { check.photo = await shrink(file, 1280, .82); showSelfiePreview(check); }
    return;
  }
  try {
    SELFIE.stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: check.facing }, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false
    });
  } catch (error) {
    toast(error?.name === 'NotAllowedError' ? 'Allow camera access to take your selfie.' : 'The camera couldn’t open.');
    return;
  }
  if (F !== check) { stopSelfieCamera(); return; }
  view(`<video id="selfieVideo" autoplay playsinline muted style="width:100%;height:100%;object-fit:cover;${check.facing === 'user' ? 'transform:scaleX(-1)' : ''}"></video>`);
  const video = $('#selfieVideo');
  video.srcObject = SELFIE.stream;
  try { await video.play(); } catch (error) {}
  acts('<button class="btn" id="selfieShoot">Take photo</button><button class="btn ghost" id="selfieFlip">Switch camera</button>');
  $('#selfieFlip').onclick = () => { check.facing = check.facing === 'user' ? 'environment' : 'user'; startSelfieCamera(check); };
  $('#selfieShoot').onclick = async () => {
    if (!video.videoWidth) return;
    const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext('2d');
    if (check.facing === 'user') { context.translate(canvas.width, 0); context.scale(-1, 1); }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    stopSelfieCamera();
    check.photo = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .82));
    if (F === check) showSelfiePreview(check);
  };
}

function showSelfiePreview(check) {
  if (check.photoUrl) URL.revokeObjectURL(check.photoUrl);
  check.photoUrl = URL.createObjectURL(check.photo);
  view(`<img src="${check.photoUrl}" alt="Your selfie" style="width:100%;height:100%;object-fit:cover"><p id="weeklyStatus" role="status" style="position:absolute;left:12px;right:12px;bottom:12px;margin:0;padding:10px 12px;border-radius:12px;background:rgba(0,0,0,.6)">Looks good?</p>`);
  acts('<button class="btn" id="weeklySend">Submit for verification</button><button class="btn ghost" id="selfieRetake">Retake</button>');
  $('#selfieRetake').onclick = () => startSelfieCamera(check);
  $('#weeklySend').onclick = () => submitSelfie(check);
}

async function submitSelfie(check) {
  const send = $('#weeklySend'), retake = $('#selfieRetake'), status = $('#weeklyStatus');
  send.disabled = retake.disabled = true;
  status.textContent = 'Checking your First…';
  try {
    const selfie = await imageBase64(check.photo);
    const viaModels = () => verifyWithModels('first', check.photo, check.week, text => { status.textContent = text; });
    const { data } = window.CCE_VERIFY_API
      ? { data: await viaModels() }
      : await withFallback(() => CAP.fn('verifyWeeklyFirst')({ week: check.week, selfie, keep: check.keep }), viaModels);
    if (F !== check) return;
    if (!data.accepted) {
      status.textContent = data.reason || 'We couldn’t verify this photo. Try another selfie.';
      send.disabled = retake.disabled = false;
      return;
    }
    CAP.stamps.add(check.week);
    if (data.saved) MEM.items.set(check.week, { week: check.week, title: firstForWeek(check.week), takenAt: Date.now(), photo: check.photoUrl });
    else URL.revokeObjectURL(check.photoUrl);
    renderPages();
    const b = data.breakdown;
    const bonus = b ? [b.featured ? '2× this week' : '', b.streak > 1 ? b.streak + '-week streak ×' + b.streakMultiplier.toFixed(1) : '', b.housemates ? 'house ×' + b.houseMultiplier : ''].filter(Boolean).join(', ') : '';
    status.textContent = `First verified. Your Passport is stamped${data.points ? ' and +' + data.points + ' pts added' : ''}${bonus ? ' (' + bonus + ')' : ''}.` +
      (check.keep && data.saved === false ? ' The photo couldn’t be saved to Memories.' : '');
    acts('<button class="btn" id="weeklyDone">See my stamp</button>');
    FX.burstFrom(status, 34);
    FX.pop(status, 1.06);
    $('#weeklyDone').onclick = () => {
      $('#flowX').click();
      tab('passport');
      FX.stamp(document.querySelector(`#pg-passport [data-week="${check.week}"] b`));
    };
  } catch (error) {
    if (F !== check) return;
    status.textContent = error.message;
    send.disabled = retake.disabled = false;
  }
}

// ---------- Digital Memories ----------
// Verified selfies saved on the server. Photos come back through a function, so no public URL exists.
const MEM = { items: new Map(), loaded: false };
async function loadMemories() {
  if (!CAP.db || !CAP.me) return;
  try {
    const snapshot = await CAP.db.collection('memories/' + CAP.me + '/items').get();
    for (const doc of snapshot.docs) {
      const week = doc.get('week');
      if (!MEM.items.has(week)) MEM.items.set(week, { week, title: doc.get('title') || firstForWeek(week), takenAt: doc.get('takenAt')?.toMillis?.() ?? 0, photo: null });
    }
  } catch (error) { console.warn('Memories could not load', error); }
  MEM.loaded = true;
  renderPages();
}
async function memoryPhoto(item) {
  if (item.photo) return item.photo;
  item.pending ??= CAP.fn('getMemoryPhoto')({ week: item.week }).then(({ data }) => {
    const bytes = Uint8Array.from(atob(data.photo), c => c.charCodeAt(0));
    item.photo = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
    return item.photo;
  }).finally(() => { item.pending = null; });
  return item.pending;
}
const sortedMemories = () => [...MEM.items.values()].sort((a, b) => a.week - b.week);
function memoriesCard() {
  const items = sortedMemories();
  if (!items.length) return `<div class="card"><b>Memories</b><p style="margin:4px 0;color:var(--mute);font-size:14px">${MEM.loaded ? 'Your verified selfies collect here. At the end of each season, turn them into a recap video.' : 'Loading…'}</p></div>`;
  return `<div class="card"><b>Memories</b><p style="margin:4px 0 10px;color:var(--mute);font-size:14px">${items.length} ${items.length === 1 ? 'moment' : 'moments'} saved. Only you can see them.</p>
    <div class="mem-grid">${items.map(item => `<button class="mem" data-mem="${item.week}" aria-label="Week ${item.week}: ${esc(item.title)}"><img alt="" data-mem-img="${item.week}"><span>Wk ${item.week}</span></button>`).join('')}</div>
    <button class="btn" id="memRecap" style="margin-top:12px" ${items.length < 2 ? 'disabled' : ''}>Make my recap video</button>
    ${items.length < 2 ? '<small style="color:var(--mute)">Save at least two Firsts to make a recap.</small>' : ''}</div>`;
}
function wireMemories() {
  document.querySelectorAll('[data-mem-img]').forEach(img => {
    const item = MEM.items.get(+img.dataset.memImg);
    if (item) memoryPhoto(item).then(url => { img.src = url; }).catch(() => { img.alt = 'Photo unavailable'; });
  });
  document.querySelectorAll('[data-mem]').forEach(button => button.onclick = () => openMemory(MEM.items.get(+button.dataset.mem)));
  const recap = $('#memRecap');
  if (recap) recap.onclick = makeRecap;
}
async function openMemory(item) {
  if (!item) return;
  sheet(`<span class="tag">Week ${item.week}</span><h3 id="shT">${esc(item.title)}</h3>${item.takenAt ? `<p style="margin:0 0 10px;color:var(--mute)">${new Date(item.takenAt).toLocaleDateString('en-CA', { month: 'long', day: 'numeric', year: 'numeric' })}</p>` : ''}
    <img id="memBig" alt="Your Week ${item.week} selfie" style="width:100%;border-radius:14px;display:block;margin-bottom:12px;background:var(--fill);min-height:120px">
    <button class="btn ghost" id="memDelete" style="color:#A80014">Remove from Memories</button><button class="btn" id="later" style="margin-top:10px">Done</button>`);
  $('#later').onclick = closeSheet;
  memoryPhoto(item).then(url => { const img = $('#memBig'); if (img) img.src = url; }).catch(() => {});
  $('#memDelete').onclick = async () => {
    $('#memDelete').disabled = true;
    try {
      await CAP.fn('deleteMemories')({ week: item.week });
      if (item.photo) URL.revokeObjectURL(item.photo);
      MEM.items.delete(item.week);
      closeSheet(); renderPages(); toast('Removed from Memories. Your stamp stays.');
    } catch (error) { $('#memDelete').disabled = false; toast(error.message); }
  };
}

// Recap video: slides drawn on a canvas and recorded on the phone. Photos never leave the device to be rendered.
function drawCover(context, image, width, height, zoom) {
  const scale = Math.max(width / image.width, height / image.height) * zoom;
  context.drawImage(image, (width - image.width * scale) / 2, (height - image.height * scale) / 2, image.width * scale, image.height * scale);
}
function wrapText(context, text, x, y, maxWidth, lineHeight) {
  let line = '';
  for (const word of String(text).split(' ')) {
    if (line && context.measureText(line + word).width > maxWidth) { context.fillText(line.trim(), x, y); line = ''; y += lineHeight; }
    line += word + ' ';
  }
  context.fillText(line.trim(), x, y);
  return y;
}
async function makeRecap() {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) { toast('This device can’t record a video. Update your browser or app.'); return; }
  const items = sortedMemories();
  const picks = items.length > 24 ? Array.from({ length: 24 }, (_, i) => items[Math.round(i * (items.length - 1) / 23)]) : items;
  sheet(`<span class="tag">Recap</span><h3 id="shT">Making your recap</h3><p role="status" id="recapStatus">Loading your photos…</p><div class="bar"><i id="recapBar" style="width:0%"></i></div>`);
  const status = $('#recapStatus'), bar = $('#recapBar');
  let slides;
  try {
    slides = await Promise.all(picks.map(async item => ({ item, image: await loadImg(await memoryPhoto(item)) })));
  } catch (error) { status.textContent = 'Some photos couldn’t load. Check your connection and try again.'; return; }

  const W = 720, H = 1280, FPS = 30, font = 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const context = canvas.getContext('2d');
  const stamps = CAP.stamps?.size ?? items.length;
  const seasons = [...new Set(items.map(item => FIRSTS[Math.min(3, Math.floor((item.week - 1) / 13))][0]))];
  const timeline = [
    { dur: 2.6, draw: t => {
      context.fillStyle = '#E3001B'; context.fillRect(0, 0, W, H);
      context.globalAlpha = Math.min(1, t * 2.5); context.fillStyle = '#fff'; context.textAlign = 'center';
      context.font = `800 64px ${font}`; context.fillText('My first year', W / 2, H / 2 - 30); context.fillText('in Canada', W / 2, H / 2 + 46);
      context.font = `500 32px ${font}`; context.fillText(seasons.join(' · '), W / 2, H / 2 + 130); context.globalAlpha = 1;
    } },
    ...slides.map(({ item, image }) => ({ dur: 2.4, draw: t => {
      context.fillStyle = '#000'; context.fillRect(0, 0, W, H);
      context.globalAlpha = Math.min(1, t * 4); drawCover(context, image, W, H, 1.04 + t * .06);
      const shade = context.createLinearGradient(0, H * .6, 0, H); shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.75)');
      context.fillStyle = shade; context.fillRect(0, H * .6, W, H * .4);
      context.textAlign = 'left'; context.fillStyle = '#F5B21B'; context.font = `700 30px ${font}`; context.fillText('WEEK ' + item.week, 48, H - 170);
      context.fillStyle = '#fff'; context.font = `800 52px ${font}`; wrapText(context, item.title, 48, H - 110, W - 96, 58);
      context.globalAlpha = 1;
    } })),
    { dur: 3, draw: t => {
      context.fillStyle = '#1D1416'; context.fillRect(0, 0, W, H); context.textAlign = 'center';
      context.globalAlpha = Math.min(1, t * 3);
      const rows = [[stamps, stamps === 1 ? 'First stamped' : 'Firsts stamped'], [items.length, items.length === 1 ? 'memory saved' : 'memories saved'], [fmt(CAP.verifiedBalance ?? 0), 'points earned']];
      rows.forEach(([value, label], i) => {
        const y = 400 + i * 240; context.fillStyle = '#F5B21B'; context.font = `800 110px ${font}`; context.fillText(String(value), W / 2, y);
        context.fillStyle = '#fff'; context.font = `500 34px ${font}`; context.fillText(label, W / 2, y + 56);
      });
      context.globalAlpha = 1;
    } },
    { dur: 2.4, draw: t => {
      context.fillStyle = '#E3001B'; context.fillRect(0, 0, W, H); context.textAlign = 'center'; context.fillStyle = '#fff';
      context.globalAlpha = Math.min(1, t * 3); context.font = `800 56px ${font}`; context.fillText('Here’s to the next first.', W / 2, H / 2);
      context.font = `700 32px ${font}`; context.fillText('Coca-Cola Experiences', W / 2, H - 120); context.globalAlpha = 1;
    } }
  ];
  const total = timeline.reduce((sum, slide) => sum + slide.dur, 0);
  const mime = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(type => MediaRecorder.isTypeSupported?.(type)) || '';
  const stream = canvas.captureStream(FPS);
  const recorder = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 4_000_000 });
  const chunks = [];
  recorder.ondataavailable = event => { if (event.data?.size) chunks.push(event.data); };
  const stopped = new Promise(resolve => { recorder.onstop = resolve; });
  timeline[0].draw(0);
  recorder.start(500);
  status.textContent = 'Recording your recap. Keep this screen open.';
  const start = performance.now();
  await new Promise(resolve => {
    const frame = now => {
      const elapsed = (now - start) / 1000;
      if (elapsed >= total) { resolve(); return; }
      let offset = elapsed;
      const slide = timeline.find(candidate => (offset -= candidate.dur) < 0) || timeline[timeline.length - 1];
      slide.draw((offset + slide.dur) / slide.dur);
      bar.style.width = Math.min(100, elapsed / total * 100) + '%';
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  recorder.stop();
  await stopped;
  stream.getTracks().forEach(track => track.stop());
  const type = (recorder.mimeType || mime || 'video/webm').split(';')[0];
  const blob = new Blob(chunks, { type });
  const url = URL.createObjectURL(blob);
  const filename = 'my-coca-cola-experiences-recap.' + (type === 'video/mp4' ? 'mp4' : 'webm');
  sheet(`<span class="tag">Recap</span><h3 id="shT">Your recap is ready</h3><video src="${url}" controls playsinline style="width:70%;display:block;margin:0 auto 12px;border-radius:14px;background:#000"></video>
    <button class="btn" id="recapShare">Save or share</button><button class="btn ghost" id="later" style="margin-top:10px">Done</button>`);
  $('#later').onclick = () => { URL.revokeObjectURL(url); closeSheet(); };
  $('#recapShare').onclick = () => saveOrShare(blob, filename, 'My first year in Canada');
}

// Native apps use the Capacitor Filesystem and Share plugins; browsers use the Web Share API or a download.
async function saveOrShare(blob, filename, title) {
  const plugins = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins : null;
  try {
    if (plugins?.Filesystem && plugins?.Share) {
      const data = await imageBase64(blob);
      const { uri } = await plugins.Filesystem.writeFile({ path: filename, data, directory: 'CACHE' });
      await plugins.Share.share({ title, files: [uri] });
      return;
    }
    const file = new File([blob], filename, { type: blob.type });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ title, files: [file] }); return; }
  } catch (error) {
    if (error?.name === 'AbortError' || /cancel/i.test(error?.message || '')) return;
    console.warn('Share failed', error);
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob); link.download = filename;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  toast('Recap downloaded');
}

const CLOUD_PREFS = ['aiOk','board','coarse','family','share','houseOnly','sqPts','nudgeOk','rsvpVis','liveVis'];
let prefsTimer;
function saveCloudPreferences(){
  if (!CAP.fn || !CAP.me || !CAP.db) return;
  const user=CAP.me;
  clearTimeout(prefsTimer);
  prefsTimer=setTimeout(()=>{
    const data=Object.fromEntries(CLOUD_PREFS.map(key=>[key,!!S[key]]));
    CAP.db.doc('accountPreferences/'+user).set(data,{merge:true}).catch(error=>console.warn('Preferences could not sync',error));
  },500);
}
// In a house, the balance shown and spent is the shared pool; otherwise it's the user's own points.
let poolUnsub=null,poolFor=null;
function watchPool(){
 const code=S.house||'';if(poolFor===code)return;poolFor=code;
 if(poolUnsub){poolUnsub();poolUnsub=null}CAP.pool=null;
 if(code&&CAP.db)poolUnsub=CAP.db.doc('housePools/'+code).onSnapshot(d=>{CAP.pool=d.exists?d.data():{earned:0,spent:0,contributions:{}};updateBalance();renderFeed()},()=>{});
 updateBalance()}
function updateBalance(){
 const before=CAP.verifiedBalance;
 const pool=S.house?CAP.pool:null;
 CAP.verifiedBalance=pool?(pool.earned??0)-(pool.spent??0):(CAP.personal??0);
 CAP.prizeEntries=pool?(pool.prizeEntries??0):(CAP.personalEntries??0);
 renderHouseCard();hud();if(before!=null&&CAP.verifiedBalance>before)FX.fizz($('#houseCard'));if($('#pg-rewards'))renderCloudRewards()}
async function loadCloudAccount(){
  if (!CAP.fn || !CAP.me || !CAP.db) return;
  const user=CAP.me;
  try {
    const record=await CAP.db.doc('accountPreferences/'+user).get();
    for(const key of CLOUD_PREFS) if(typeof record.get(key)==='boolean') S[key]=record.get(key);
  } catch(error) { console.warn('Preferences could not load',error); }
  CAP.db.doc('openingAccounts/'+user).onSnapshot(record=>{
    if(CAP.me!==user)return;
    CAP.personal=(record.get('verifiedPoints')??0)+(record.get('eventPoints')??0)+(record.get('firstPoints')??0)-(record.get('spentPoints')??0)-(record.get('pooledPoints')??0);
    CAP.personalEntries=record.get('prizeEntries')??0;
    updateBalance();
    // A streak is live only if the last in-week First was this week or last week.
    const sw=record.get('streakWeek')??0;
    CAP.streak=CAP.activeWeek&&sw>=CAP.activeWeek-1?(record.get('streak')??0):0;
    hud();
    if($('#pg-rewards'))renderCloudRewards();
  },error=>console.warn('Balance could not load',error));
}

async function loadCampaign() {
  if (!CAP.fn || !CAP.me || !CAP.db) return;
  CAP.stamps = new Set();
  const [weeks, stamps, events] = await Promise.allSettled([
    CAP.db.collection('campaignWeeks').where('enabled', '==', true).limit(52).get(),
    CAP.db.collection('openingAccounts/' + CAP.me + '/stamps').limit(52).get(),
    CAP.db.collection('campaignEvents').where('enabled', '==', true).limit(100).get()
  ]);
  if (weeks.status === 'fulfilled') {
    const now = Date.now();
    const active = weeks.value.docs.find(doc => doc.get('opensAt') <= now && now < doc.get('closesAt'));
    const week = Number(active?.id);
    if (Number.isInteger(week) && week >= 1 && week <= 52) CAP.activeWeek = week;
  }
  // No weeks published to the database: use the built-in calendar (Mondays from 2026-09-07, Toronto), as the server does.
  if (!CAP.activeWeek) {
    const week = Math.floor((Date.now() - Date.UTC(2026, 8, 7, 4)) / 6048e5) + 1;
    if (week >= 1 && week <= 52) CAP.activeWeek = week;
  }
  if (stamps.status === 'fulfilled') {
    CAP.stamps = new Set(stamps.value.docs.map(doc => doc.get('week')));
  }
  EVENTS = events.status === 'fulfilled' ? events.value.docs.map(doc => {
    const event = doc.data();
    return {
      id: doc.id, pin: event.pin, title: String(event.title ?? ''), where: String(event.where ?? ''),
      what: String(event.description ?? ''), pts: event.points, start: event.opensAt,
      dur: event.closesAt - event.opensAt, cap: event.capacity, going: 0, here: 0
    };
  }).filter(event => event.title && Number.isFinite(event.start) && event.dur > 0 && event.cap > 0) : [];
  for (const pin of PINS) if (pin.type === 'hub') pin.ev = null;
  for (const event of EVENTS) {
    const pin = pinOf(event);
    if (pin) pin.ev = event.id;
  }
  hud();
}

function startFlow(p){if(p.type==='exp'){openWeeklySubmission();return}F={p,exp:p.type==='exp',step:p.type==='exp'?0:7};$('#flow').classList.add('show');step()}
$('#flowX').onclick=()=>{if(LIVE.stop)LIVE.stop();stopSelfieCamera();$('#flow').classList.remove('show','opening');F=null};
const view=h=>{$('#view').innerHTML=h},acts=h=>{$('#acts').innerHTML=h};
function dots(){const seq=F.demo?[2,3,4,5]:F.exp?[0,1,2,3,4,5,9]:[7,9],n=seq.length,i=seq.indexOf(F.step);$('#dots').innerHTML=Array.from({length:n},(_,k)=>`<i class="${k<=i?'on':''}"></i>`).join('')}
function li(label,state,why=''){return `<li class="${state==='ok'?'ok2':state==='bad'?'bad':''}"><span class="c">${state==='bad'?ICON.warn:ICON.check}</span><span>${esc(label)}${why?`<span class="why">${esc(why)}</span>`:''}</span></li>`}
async function step(){
 if(!F)return;dots();const p=F.p,me=F;
 if(F.step===0){$('#flowT').textContent='Snap the moment';
  view(`<div style="text-align:center;padding:24px"><div style="font:700 20px var(--f);margin-bottom:8px">${esc(p.name)}</div><div style="opacity:.8">Take a photo of your First. Claude checks it matches, then it’s deleted unless you choose to post it.</div></div>`);
  acts(`<button class="btn" id="a1">Take or choose a photo</button><button class="btn ghost" id="a2">Use sample photo</button>`);
  $('#a1').onclick=async()=>{const f=await pickFile();if(f&&F===me){F.photo=f;F.step=1;step()}};
  $('#a2').onclick=async()=>{F.photo=await (await fetch('moment.jpg')).blob();F.step=1;step()};return}
 if(F.step===1){$('#flowT').textContent='AI photo check';
  F.photoUrl&&URL.revokeObjectURL(F.photoUrl);F.photoUrl=URL.createObjectURL(F.photo);
  const L=['Matches “'+p.name+'”','Shows the activity in context'];
  view(`<img class="thumb" src="${F.photoUrl}" alt="Your photo" style="position:absolute;inset:0;opacity:.35"><div style="position:relative;width:100%;display:flex;flex-direction:column;align-items:center;gap:14px"><b style="font:700 18px var(--f)">Claude is looking at your photo</b><ul class="checks" id="ck">${L.map(l=>li(l)).join('')}</ul><div class="note" id="why"></div></div>`);
  acts('<button class="btn" disabled>Checking…</button>');
  let r=null,err=null;if(S.aiOk){try{r=await askJSON(photoPrompt(p),F.photo)}catch(e){err=e}}else err={code:'off'}
  if(F!==me)return;
  if(!r){F.ai={verdict:'review',caption:''};
   $('#ck').innerHTML=L.map(l=>li(l,'bad','Not checked')).join('');
   $('#why').textContent=err&&err.code==='off'?'You turned off AI photo checks, so a person reviews this photo instead.':err&&err.code==='not_granted'?'AI check was not allowed in this view, so this photo goes to a person for review.':'The AI check isn’t available here, so this photo goes to a person for review.';
   acts(`<button class="btn" id="a1">Continue to DrinkNN check</button><button class="btn ghost" id="a2">Retake photo</button>`)}
  else{F.ai=r;const st=[r.matches_task,r.verdict==='pass'];
   const items=$('#ck').querySelectorAll('li');
   for(let k=0;k<4;k++){await new Promise(z=>setTimeout(z,380));if(F!==me)return;items[k].outerHTML=li(L[k],st[k]?'ok':'bad')}
   $('#why').textContent=(r.verdict==='pass'?'Looks good. ':r.verdict==='review'?'Not sure, so a person will double-check. ':'This doesn’t look like this week’s First. ')+(r.reason||'');
   acts(r.verdict==='fail'?`<button class="btn" id="a2">Retake photo</button><button class="btn ghost" id="a1">Ask a person to review</button>`:`<button class="btn" id="a1">Continue to DrinkNN check</button><button class="btn ghost" id="a2">Retake photo</button>`)}
  $('#a1').onclick=()=>{F.step=2;step()};$('#a2').onclick=()=>{F.step=0;step()};return}
 if(F.step===2){$('#flowT').textContent=F.demo?'DrinkNN demo':'DrinkNN';F.pkg=F.pkg||'can';const pr=PROFILES[F.pkg];
  const how={can:['Start with the <b>sealed</b> can in frame','<b>Open it</b> near the phone (we listen for the psst)','<b>Start pouring</b> into a clear glass'],
   pet:['Start with the cap on and the <b>tamper ring</b> visible','<b>Twist it open</b> near the phone (we listen for the hiss)','<b>Pour some</b> into a clear glass'],
   glass:['Start with the <b>cap on</b>, label to camera','<b>Pop the cap</b> near the phone','<b>Pour some</b> into a clear glass'],
   still:['Start with the cap on and the <b>tamper ring</b> visible','<b>Twist it open</b> on camera','<b>Pour some</b> or take a sip so the level drops']}[F.pkg];
  view(`<div style="padding:18px;width:100%"><div style="font:700 19px var(--f);margin-bottom:10px">What are you opening?</div><div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px">${Object.entries(PROFILES).filter(([,profile])=>!F.demo||!profile.till).map(([k,v])=>`<button class="btn sm" data-pkg="${k}" style="background:${k===F.pkg?'#fff':'#2E1C1F'};color:${k===F.pkg?'#A80014':'#fff'}" aria-pressed="${k===F.pkg}">${v.label}</button>`).join('')}</div><ol style="margin:0;padding-left:22px;line-height:1.85;opacity:.92">${how.map(h=>`<li>${h}</li>`).join('')}</ol><div class="note" style="width:100%;margin-top:12px">Live check takes about 6 seconds and stops by itself once it has seen the Coke, heard it open and seen the pour. A seal only breaks once, so this proves a fresh drink. Nothing leaves your phone.</div></div>`);
  $('#view').querySelectorAll('[data-pkg]').forEach(b=>b.onclick=()=>{const k=b.dataset.pkg;if(PROFILES[k].till){F.step=7;step();return}F.pkg=k;step()});
  cnnRestore(true);
  acts(canLive()?`<button class="btn" id="a1">Start live check</button><button class="btn ghost" id="a2">Choose a video</button>`:`<button class="btn" id="a1">Record DrinkNN check</button><button class="btn ghost" id="a2">Choose a video</button>`);
  const go=async cap=>{const f=await pickFile('video/*',cap);if(f&&F===me){F.video=f;F.step=3;step()}};
  $('#a1').onclick=canLive()?async()=>{const b=await liveCheck(me);if(b&&F===me){F.video=b;F.live=true;F.step=3;step()}else if(F===me&&!b)step()}:()=>go('environment');$('#a2').onclick=()=>go(null);return}
 if(F.step===3){$('#flowT').textContent='Running DrinkNN';
  const vu=URL.createObjectURL(F.video);
  const LBL=[{can:'Opening sound (psst)',pet:'Cap-twist hiss',glass:'Cap pop',still:'Opening sound (not needed)'}[F.pkg||'can'],'Coca-Cola Company drink','Sealed, then opened',(F.pkg==='still'?'Poured or level dropped':'Poured into a glass')];
  view(`<video src="${vu}" muted playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.4"></video><div style="position:relative;width:100%;display:flex;flex-direction:column;align-items:center;gap:12px"><b style="font:700 18px var(--f)" id="pst">Listening for the opening…</b><ul class="checks" id="pk">${LBL.map(l=>li(l)).join('')}</ul><div class="note" id="pwhy"></div></div>`);
  acts('<button class="btn" disabled>Analyzing…</button>');
  const R=await analyzePop(F.video,s=>{if(F===me)$('#pst').textContent=s},F.pkg||'can');if(F!==me)return;F.pop=R;
  // live mode saw the order of events: the Coke on camera first, then the opening sound
  const LS=F.live&&F.liveSeq;if(LS&&R.opened!==true&&LS.sealedAt!=null&&R.psst.found&&R.psst.t>LS.sealedAt-0.3){R.opened=true;R.openWhy=`Coke on camera at ${LS.sealedAt.toFixed(1)} s, opened at ${R.psst.t.toFixed(1)} s`}
  const items=$('#pk').querySelectorAll('li');const set=(k,st,why)=>{items[k].outerHTML=li(LBL[k],st,why)};
  const heard=R.psst.found||(R.soundP!=null&&R.soundP>=0.5),sp=R.soundP!=null?`, sound model ${Math.round(R.soundP*100)}% can opening`:'';
  set(0,F.pkg==='still'?'ok':heard?'ok':'bad',F.pkg==='still'?'Still drinks don’t make an opening sound':R.psst.found?`at ${R.psst.t.toFixed(1)} s, ${Math.round(R.psst.rise)} dB above room noise${sp}`:(R.psst.why||'')+sp);
  set(1,R.brand===true?'ok':'bad',R.brandWhy);set(2,R.opened===true?'ok':'bad',R.openWhy);set(3,R.pour===true?'ok':'bad',R.pourWhy);
  $('#pst').textContent='DrinkNN check done';$('#pwhy').textContent=R.engine;
  acts('<button class="btn" id="a1">Next: product code</button><button class="btn ghost" id="a2">Record again</button>');
  $('#a1').onclick=()=>{F.step=4;step()};$('#a2').onclick=()=>{F.step=2;step()};return}
 if(F.step===4){$('#flowT').textContent='Product code';
  view(`<div style="padding:22px;text-align:center"><div style="font:700 21px var(--f);margin-bottom:8px">Photograph the code</div><div style="opacity:.85">On the ${esc((PROFILES[F.pkg||'can']||PROFILES.can).codeAt)}. It shows the best-before date, plant and time it was made.</div></div>`);
  acts(`<button class="btn" id="a1">Take photo of the code</button><button class="btn ghost" id="a2">Skip (lower score)</button>`);
  $('#a1').onclick=async()=>{const f=await pickFile('image/*','environment');if(!f||F!==me)return;
   view(`<div style="width:100%;display:flex;flex-direction:column;align-items:center;gap:12px"><b style="font:700 17px var(--f)" id="ost">Reading the code on your phone…</b><div class="prog"><i id="pb"></i></div></div>`);acts('<button class="btn" disabled>Reading…</button>');
   let text='';try{text=await ocr(f,pr=>{if(F===me){$('#pb').style.width=pr*100+'%'}})}catch(e){}
   if(F!==me)return;F.lot=parseLot(text);F.step=5;step()};
  $('#a2').onclick=()=>{F.lot={ok:false,why:'Skipped'};F.step=5;step()};return}
 if(F.step===5){$('#flowT').textContent='Fraud check';
  view(`<div class="empty" style="color:#fff">Scoring this check-in…</div>`);acts('<button class="btn" disabled>Scoring…</button>');
  const V=await scoreCheck(F);if(F!==me)return;F.verdict=V;
  const col=V.decision==='approve'?'#2BB673':V.decision==='review'?'#E8A21B':'#E84B4B';
  view(`<div class="ocr" style="font-family:var(--f)"><div style="display:flex;align-items:center;gap:14px;margin-bottom:10px"><div style="font:700 52px var(--f);color:${col}">${V.score}</div><div><b style="font:700 18px var(--f)">${V.decision==='approve'?'Approved':V.decision==='review'?'Sent to human review':'Rejected'}</b><div style="opacity:.75;font-size:13px">Risk score out of 100. Lower is safer</div></div></div><div class="lbl">Why</div>${V.factors.length?V.factors.map(f=>`<div style="display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid #3A2629"><span>${esc(f[0])}</span><b style="color:#FFB4B4">+${f[1]}</b></div>`).join(''):'<div style="padding:6px 0">No risk signals</div>'}<div class="lbl">Can code</div><div>${F.lot&&F.lot.ok?esc(F.lot.label):'Not read'}</div></div>`);
  if (F.demo) {
    acts('<button class="btn" id="a2">Run another check</button><button class="btn ghost" id="a1">Close demo</button>');
    $('#a2').onclick=openDrinkNNDemo;
    $('#a1').onclick=()=>$('#flowX').click();
    return;
  }
  if(V.decision==='reject'){acts('<button class="btn" id="a2">Try again</button>');$('#a2').onclick=()=>{F.step=2;step()}}
  else{acts(`<button class="btn" id="a1">${V.decision==='review'?'Continue (points held)':'Collect points'}</button>`);$('#a1').onclick=()=>{F.step=9;step()}}
  return}
 if(F.step===7){$('#flowT').textContent='Scan at the till';
  const code='CK'+Math.random().toString(36).slice(2,8).toUpperCase();F.till=code;
  let cells='';const r=(s=>()=>(s=(s*48271)%2147483647)/2147483647)(code.charCodeAt(3)*977);
  for(let y=0;y<21;y++)for(let x=0;x<21;x++){const f=(x<7&&y<7)||(x>13&&y<7)||(x<7&&y>13);const k=f?((x%14===0||x%14===6||y%14===0||y%14===6)||(x%14>=2&&x%14<=4&&y%14>=2&&y%14<=4)):r()<.5;cells+=`<i class="${k?'k':''}"></i>`}
  view(`<div style="text-align:center;padding:16px"><div style="font:700 19px var(--f)">Show this to the cashier</div><div class="qr" style="margin:14px auto">${cells}</div><div style="font:700 20px var(--f);letter-spacing:.06em">${code}</div><div class="note" style="margin:10px auto 0">The store’s till records the Coke you buy. No receipt photo needed.</div></div>`);
  acts('<button class="btn" id="a1">Cashier scanned it (demo)</button>');$('#a1').onclick=()=>{F.verdict={score:0,decision:'approve',factors:[]};F.step=9;step()};return}
 // step 9: reward + share
 $('#flowT').textContent=F.exp?'First unlocked':'Points added';
 let gain=p.pts;S.pts+=gain;if(F.exp){S.weekDone=true;S.done=Math.max(S.done,S.week)}else S.spots.push(p.id);save();hud();
 const tog=F.exp?togetherBonus():null;if(tog)gain+=25;
 const toFree=400-(S.pts%400);
 view(`<div class="win"><div class="big">+${gain}</div><div style="font:700 22px var(--f);margin:6px 0">${F.exp?'Week '+S.week+': '+esc(p.name):'Coke Spot purchase'}</div><div style="opacity:.85">${(F.verdict&&F.verdict.decision==='review')||(F.ai&&F.ai.verdict==='review')?'Points held until a quick human review. ':''}${tog?`Includes +25 together bonus: ${esc(tog.join(' and '))} finished this week too. `:''}${toFree} pts to your next free Coke</div></div>`);
 for(let k=0;k<18;k++){const b=document.createElement('i');b.className='bub';const s=8+Math.random()*26;Object.assign(b.style,{width:s+'px',height:s+'px',left:Math.random()*100+'%',animationDuration:(2+Math.random()*2.5)+'s',animationDelay:Math.random()*.8+'s'});$('#view').appendChild(b)}
 if(F.exp){acts(`<textarea id="cap" rows="3" aria-label="Caption" maxlength="160"></textarea><button class="btn" id="post">Post to Feed</button><div class="row" style="gap:10px"><button class="btn ghost" id="story">Instagram story</button><button class="btn ghost" id="fam">Text family</button></div>`);
  $('#cap').value=(F.ai&&F.ai.caption)||'My first Canadian snowfall, and somehow it’s even colder than they warned me.';
  $('#post').onclick=()=>postToFeed(F,$('#cap').value);$('#story').onclick=()=>storyCard(F,$('#cap').value);
  $('#fam').onclick=()=>{navigator.clipboard?.writeText(`Maa, Week ${S.week} done: ${p.name}! ${$('#cap').value}`).then(()=>toast('Message copied. Paste it in the family group'),()=>toast('Copy blocked in this view'))}}
 else{acts('<button class="btn" id="a1">Back to map</button>');$('#a1').onclick=()=>$('#flowX').click()}
 renderPages()}

// ---------- social ----------
async function postToFeed(f,caption){
 const b=$('#post');if(!CAP.db||!CAP.me){toast('Sign in on claude.ai to post to the shared Feed');return}
 b.disabled=true;b.textContent='Posting…';
 let img=null;if(CAP.assets&&f.photo){try{const a=await CAP.assets.upload(await shrink(f.photo,1080,.82));img=a.id}catch(e){}}
 try{await CAP.db.collection(S.houseOnly&&S.house?'houses/'+S.house+'/posts':'posts').add({uid:CAP.me,aud:S.houseOnly&&S.house?'house':'all',sq:S.houseOnly&&S.house?S.house:'',week:S.week,title:f.p.name,caption:String(caption).slice(0,160),img,city:'Waterloo',ts:Date.now()});
  b.textContent='Posted';toast(img?'Posted to the Feed':'Posted (photo couldn’t upload from this view)');setTimeout(()=>{$('#flowX').click();tab('feed')},700)}
 catch(e){b.disabled=false;b.textContent='Post to Feed';toast(e&&e.code==='invalid_argument'?'You need Contributor access to post':'Couldn’t post. Try again')}}
async function storyCard(f,caption){
 const c=document.createElement('canvas');c.width=1080;c.height=1920;const x=c.getContext('2d');
 const u=URL.createObjectURL(f.photo);const im=await loadImg(u);URL.revokeObjectURL(u);
 const k=Math.max(1080/im.width,1400/im.height);x.drawImage(im,(1080-im.width*k)/2,(1400-im.height*k)/2,im.width*k,im.height*k);
 x.fillStyle='#E3001B';x.fillRect(0,1400,1080,520);x.fillStyle='rgba(255,255,255,.12)';for(let i=0;i<14;i++){x.beginPath();x.arc(80+i*73%1000,1460+(i*137)%420,10+(i*7)%28,0,7);x.fill()}
 x.fillStyle='#F5B21B';x.beginPath();x.roundRect(60,1330,330,96,48);x.fill();x.fillStyle='#1D1416';x.font='700 44px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';x.fillText(`WEEK ${S.week}`,108,1394);
 x.fillStyle='#fff';x.font='800 76px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';x.fillText(f.p.name,60,1530);
 x.font='500 40px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';const words=String(caption).split(' ');let line='',y=1610;for(const w of words){if(x.measureText(line+w).width>940){x.fillText(line,60,y);line='';y+=54}line+=w+' '}x.fillText(line,60,y);
 x.font='800 44px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';x.fillText('Coca-Cola Experiences',60,1850);
 const blob=await new Promise(r=>c.toBlob(r,'image/png'));
 if(CAP.dl){try{await CAP.dl.save({filename:`week-${S.week}-story.png`,data:blob});toast('Story image saved');return}catch(e){}}
 const url=URL.createObjectURL(blob);sheet(`<span class="tag">Story card</span><h3 id="shT">Your Week ${S.week} story</h3><img src="${url}" alt="Story card" style="width:60%;display:block;margin:10px auto;border-radius:14px"><p class="sub" style="text-align:center">Saving isn’t available in this view. Long-press or right-click the image to save it.</p><button class="btn" id="later">Done</button>`);$('#later').onclick=closeSheet}

const FEED={posts:[],pub:[],sqp:[],cheers:[],comments:[],players:[],mode:'house',status:'loading'};
let sqUnsub=null,sqSubFor='';
function mergePosts(){FEED.posts=[...FEED.pub,...FEED.sqp].sort((a,b)=>(+b.ts||0)-(+a.ts||0))}
function subHousePosts(){const db=CAP.db;if(!db||sqSubFor===(S.house||''))return;sqSubFor=S.house||'';if(sqUnsub){try{sqUnsub()}catch(e){}sqUnsub=null}FEED.sqp=[];mergePosts();
 if(!S.house)return;const code=S.house;
 sqUnsub=db.collection('houses/'+code+'/posts').orderBy('ts','desc').limit(60).onSnapshot(q=>{FEED.sqp=q.docs.map(d=>({id:d.id,_path:'houses/'+code+'/posts/'+d.id,...d.data()}));mergePosts();renderFeed()},()=>{})}
function subscribeFeed(){
 const db=CAP.db;if(!db){FEED.status='off';renderFeed();return}
 const tm=setTimeout(()=>{if(FEED.status==='loading'){FEED.status='slow';renderFeed()}},10000);
 const on=(q,k)=>q.onSnapshot(s=>{clearTimeout(tm);FEED[k]=s.docs.map(d=>({id:d.id,...d.data()}));if(k==='pub')mergePosts();FEED.status='ok';renderFeed()},()=>{clearTimeout(tm);FEED.status='err';renderFeed()});
 on(db.collection('posts').orderBy('ts','desc').limit(60),'pub');subHousePosts();
 on(db.collection('cheers').limit(1000),'cheers');
 on(db.collection('comments').orderBy('ts','asc').limit(500),'comments');
 on(db.collection('players').orderBy('pts','desc').limit(25),'players')}
let NAMES={};
async function names(ids){ids=[...new Set(ids)].filter(i=>i&&!(i in NAMES)&&!String(i).startsWith('sample-'));for(const i of ids)NAMES[i]='';if(!ids.length||!CAP.user||!CAP.user.profiles)return;try{const ps=await CAP.user.profiles(ids);for(const i of ids)NAMES[i]=(ps[i]&&ps[i].name)||'';renderFeed()}catch(e){}}
const nameOf=o=>o.demoName||NAMES[o.uid]||(o.uid===CAP.me?'You':'Newcomer');
const initials=n=>n.split(/\s+/).map(w=>w[0]||'').join('').slice(0,2).toUpperCase();
function renderFeed(){renderHouseCard();
 const pg=$('#pg-feed');if(!pg)return;
 const who0=FEED.who||'all';let h=`<header class="ph"><h2>${FEED.mode==='lb'?(FEED.rankScope==='me'?'Personal ranks':'House ranks'):FEED.mode==='posts'?'Firsts feed':esc((S.house&&houseOf(S.house)?.name)||'Your house')}</h2><p>${FEED.mode==='lb'?(FEED.rankScope==='me'?'Players ranked on points earned this season':'House vs House, on total points this season'):FEED.mode==='posts'?'What houses around you did this week':'Everyone you live with, one points pot'}</p><div class="seg" role="group" aria-label="House view"><button data-m="house" aria-pressed="${FEED.mode==='house'}">House</button><button data-m="lb" aria-pressed="${FEED.mode==='lb'}">Ranks</button><button data-m="posts" data-who="all" aria-pressed="${FEED.mode==='posts'&&who0==='all'}">Everyone</button><button data-m="posts" data-who="fr" aria-pressed="${FEED.mode==='posts'&&who0==='fr'}">Friends</button></div></header>`;
 if(FEED.mode==='house'){pg.innerHTML=h+houseHTML();pg.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{FEED.mode=b.dataset.m;if(b.dataset.who)FEED.who=b.dataset.who;renderFeed()});wireHouse(pg);names(SOC.members.map(m=>m.uid));return}
 if(FEED.status==='off')h+=`<div class="empty">The shared Feed needs you signed in on claude.ai. Your own check-ins still work.</div>`;
 else if(FEED.status==='err')h+=`<div class="empty">The Feed can’t be reached right now.</div>`;
 else if(FEED.mode==='posts'){
  if(FEED.status==='slow')h+=`<div class="empty">Still loading the Feed…</div>`;
  const FS=friendSet(),who=FEED.who||'all';
  const VIS=FEED.posts.filter(p=>p.aud!=='house'||p.uid===CAP.me||(p.sq&&p.sq===S.house));const PL=who==='fr'?VIS.filter(p=>FS.has(p.uid)):VIS;
  if(!PL.length&&FEED.status==='ok')h+=who==='fr'?`<div class="empty">No posts from friends yet. Tap Add friend on someone’s post, or start a house.</div>`:`<div class="empty">No posts yet. Finish this week’s First and be the first to post.</div>`;
  for(const p of PL){const n=nameOf(p),ch=FEED.cheers.filter(c=>c.pid===p.id),mine=ch.some(c=>c.uid===CAP.me),cm=FEED.comments.filter(c=>c.pid===p.id);
   h+=`<article class="post"><div class="hd"><span class="av">${esc(initials(n))}</span><div><b>${esc(n)}</b><small>${esc(p.city||'')}, ${esc(ago(+p.ts||0))}</small></div><span class="sp"></span>${p.uid&&p.uid!==CAP.me?`<button class="fr" data-fr="${esc(p.uid)}" aria-pressed="${(S.friends||[]).includes(p.uid)}">${(S.friends||[]).includes(p.uid)?'Friends':'Add friend'}</button>`:''}<span class="wkchip" title="${esc(p.title)}">Week ${esc(p.week)}</span></div>${imgSrc(p.img)?`<img src="${esc(imgSrc(p.img))}" alt="${esc(n)}’s photo: ${esc(p.title)}" loading="lazy">`:''}<div class="cap">${esc(p.caption)}${p.sample?'<div class="sample">Sample post</div>':''}</div><div class="ft"><button data-ch="${esc(p.id)}" aria-pressed="${mine}">${mine?ICON.cheersOn:ICON.cheers}${ch.length} Cheers</button><button data-cm="${esc(p.id)}">${ICON.cmt}${cm.length}</button></div></article>`}}
 else{h+=houseRanksHTML()}
 pg.innerHTML=h;
 pg.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{FEED.mode=b.dataset.m;if(b.dataset.who)FEED.who=b.dataset.who;renderFeed()});
 pg.querySelectorAll('[data-fr]').forEach(b=>b.onclick=()=>toggleFriend(b.dataset.fr));
 pg.querySelectorAll('[data-ch]').forEach(b=>b.onclick=()=>cheer(b.dataset.ch));
 pg.querySelectorAll('[data-cm]').forEach(b=>b.onclick=()=>comments(b.dataset.cm));
 pg.querySelectorAll('[data-scope]').forEach(b=>b.onclick=()=>{FEED.rankScope=b.dataset.scope;renderFeed()});
 const iv=$('#inv');if(iv)iv.onclick=()=>S.house?inviteHousemates():(houseAsked=false,maybeAskForHouse());
 names([...FEED.posts,...FEED.players,...FEED.comments].map(o=>o.uid))}
async function cheer(pid){if(!CAP.db||!CAP.me)return toast('Sign in to cheer');const id=(pid+'__'+CAP.me).replace(/[^A-Za-z0-9_\-.~:@+]/g,'_');const ex=FEED.cheers.some(c=>c.pid===pid&&c.uid===CAP.me);
 try{ex?await CAP.db.doc('cheers/'+id).delete():await CAP.db.doc('cheers/'+id).set({pid,uid:CAP.me,ts:Date.now()})}catch(e){toast('You need Contributor access to cheer')}}
function comments(pid){const list=()=>FEED.comments.filter(c=>c.pid===pid);
 const draw=()=>{const L=list();$('#cl').innerHTML=L.length?L.map(c=>`<div class="cmt"><b>${esc(nameOf(c))}</b>${esc(c.text)}</div>`).join(''):'<div class="empty" style="padding:12px">No comments yet</div>'};
 sheet(`<span class="tag">Comments</span><h3 id="shT">Say something nice</h3><div id="cl"></div><form class="inrow" id="cf"><input id="ci" maxlength="200" placeholder="Welcome to Canada!" aria-label="Comment"><button class="btn sm" type="submit">Send</button></form>`);draw();
 $('#cf').onsubmit=async e=>{e.preventDefault();const t=$('#ci').value.trim();if(!t)return;if(!CAP.db||!CAP.me)return toast('Sign in to comment');
  try{await CAP.db.collection('comments').add({pid,uid:CAP.me,text:t.slice(0,200),ts:Date.now()});$('#ci').value='';setTimeout(draw,300)}catch(err){toast('You need Contributor access to comment')}}}
let syncT=null,lastSync='';function syncPlayer(){subHousePosts();if(!CAP.db||!CAP.me)return;clearTimeout(syncT);syncT=setTimeout(()=>{const ref=CAP.db.doc('players/'+CAP.me);const key=S.board?S.pts+'/'+S.done+'/'+(S.weekDone?S.week:0)+'/'+S.streak:'off';if(key===lastSync)return;lastSync=key;(S.board?ref.set({uid:CAP.me,pts:S.pts,done:S.done,wk:S.weekDone?S.week:0,streak:S.streak,city:'Waterloo',ts:Date.now()}):ref.delete()).catch(()=>{})},800)}

// ---------- pages ----------
function renderPages(){
 renderFeed();
 const completed=CAP.fn?(CAP.stamps?.size??0):S.done;
 let h=`<header class="ph"><h2>Passport</h2><p>${completed} of 52 Firsts stamped. ${52-completed} to go until your One Year Canadian party.</p>${CAP.fn&&CAP.activeWeek?'<button class="btn" id="weeklyFirst">Submit this week’s First</button>':''}</header>`;
 let n=0;for(const[season,list]of FIRSTS){h+=`<div class="season">${season}</div><div class="grid">`;for(const f of list){n++;const st=CAP.fn?(CAP.stamps?.has(n)?'done':n===CAP.activeWeek?'now':''):(n<S.done+1&&!(n===S.week&&!S.weekDone)?'done':n===S.week?'now':'');h+=CAP.fn?`<button class="stamp ${st}" data-week="${n}" aria-label="Week ${n}: ${esc(f)}, ${st==='done'?'stamped':'+'+expectedPoints(n)+' points'}"><b>${n}</b>${esc(f)}<small>${st==='done'?'Stamped':'+'+expectedPoints(n)+(n===CAP.activeWeek?' · 2×':'')}</small></button>`:`<div class="stamp ${st}" title="Week ${n}: ${f}"><b>${n}</b>${f}</div>`}h+='</div>'}
 if(CAP.fn)h=h.replace('</header>','</header>'+memoriesCard());
 $('#pg-passport').innerHTML=h;wireMemories();
 document.querySelectorAll('#pg-passport [data-week]').forEach(b=>b.onclick=()=>openWeeklySubmission(+b.dataset.week));
 const weeklyFirst=$('#weeklyFirst');if(weeklyFirst)weeklyFirst.onclick=openWeeklySubmission;
 const prog=S.pts%400;
 const CAT=[['Free Coca-Cola, any 500 mL','At any Coke Spot partner',400],['Movie night for two','Cinema partner, drinks included',1500],['Cricket watch party, front row','Includes a combo meal',2500],['Pro hockey game, 2 tickets','Partner-funded',4000]];
 $('#pg-rewards').innerHTML=`<header class="ph"><h2>${fmt(S.pts)} pts</h2><p>${400-prog} pts to your next free Coca-Cola. Spend points like cash.</p></header>
 <div class="prize"><h3>A trip home</h3><span class="when">Grand prize, drawn at Week 52</span><p>Return flights and spending money (prize details to be confirmed with Coca-Cola). Each 1,500 pts buys one entry.</p><div class="row" style="margin-top:14px"><b>${S.entries} ${S.entries===1?'entry':'entries'}</b><span class="sp"></span><button class="btn sm" id="enter" ${S.pts<1000?'disabled':''}>Enter for 1,000 pts</button></div><small class="fine">No purchase necessary: free entry by mail. Skill-testing question required. Open to residents of Canada 18+.</small></div>
 <div class="card">${CAT.map((c,i)=>`<div class="rw"><div><b>${c[0]}</b><small>${c[1]}</small></div><button class="btn sm" data-r="${i}" ${S.pts<c[2]?'disabled':''}>${fmt(c[2])}</button></div>`).join('')}</div>
 <div class="card"><b>How to earn</b>${[['Weekly Experience','+100'],['Extra Coca-Cola purchase (max 5 a week)','+20'],['Event hub check-in','+50'],['Bring a newcomer friend','+50'],['4-week streak','+100']].map(r=>`<div class="rw"><span>${r[0]}</span><span class="cost">${r[1]}</span></div>`).join('')}</div>`;
 const en=$('#enter');if(en)en.onclick=()=>{S.pts-=1000;S.entries++;save();hud();renderPages();toast('Entered! Good luck at Week 52')};
 document.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{const c=CAT[+b.dataset.r];S.pts-=c[2];save();hud();renderPages();redeem(c[0])});
 if(CAP.fn){renderCloudRewards();return renderPagesRest()}
 renderPagesRest()}
function houseContribHTML(){const c=CAP.pool?.contributions||{},rows=Object.entries(c).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);if(!rows.length)return '<div class="card"><b>Who put in what</b><p style="margin:4px 0;color:var(--mute)">Nothing yet. Every verified First and Coke from anyone in the house lands here.</p></div>';const top=rows[0][1];return '<div class="card"><b>Who put in what</b>'+rows.map(([uid,v])=>{const nm=uid===CAP.me?'You':nameOf({uid});return '<div class="rw"><span class="av">'+esc(initials(uid===CAP.me?(NAMES[CAP.me]||'You'):nm))+'</span><div style="flex:1"><b>'+esc(nm)+'</b><div class="bar" style="margin:4px 0 0"><i style="width:'+Math.max(4,v/top*100)+'%"></i></div></div><span class="cost">'+esc(fmt(v))+'</span></div>'}).join('')+'</div>'}
function renderCloudRewards(){
 const bal=CAP.verifiedBalance??0,items=REWARDS.filter(r=>r.id!=='prize-entry'),now=items.filter(r=>r.cost<=bal),later=items.filter(r=>r.cost>bal);
 const house=S.house?esc(houseOf(S.house)?.name||'your house'):'';
 const row=(r,can)=>`<div class="rw"><div style="flex:1"><b>${esc(r.name)}</b><small>${can?esc(r.where):fmt(r.cost-bal)+' pts to go'}</small></div><button class="btn sm" data-redeem="${r.id}" ${can?'':'disabled'}>${can?'Get it · ':''}${fmt(r.cost)}</button></div>`;
 $('#pg-rewards').innerHTML=`<header class="ph"><h2>Spend the pot</h2><p>${S.house?`<span id="verifiedBalance">${fmt(bal)}</span> pts in ${house}’s pot. Anyone in the house can spend it.`:`<span id="verifiedBalance">${fmt(bal)}</span> pts. Join your house to pool them.`}</p></header>
 <div class="card rw-lead"><b>${now.length?(S.house?'Your house can get now':'You can get now'):'Nothing unlocked yet'}</b>${now.length?now.map(r=>row(r,true)).join(''):`<p style="margin:0;color:var(--sec)">${later.length?fmt(later[0].cost-bal)+' pts to '+esc(later[0].short)+'. Every First and every Coke counts.':''}</p>`}</div>
 ${later.length?`<div class="card"><b>Coming up</b>${later.map(r=>row(r,false)).join('')}</div>`:''}
 ${S.house?houseContribHTML():'<div class="card"><b>Pool points with your house</b><p style="margin:4px 0 10px;color:var(--sec)">Join or start your house to put everyone’s points in one pot.</p><button class="btn" id="rwHouse">Set up my house</button></div>'}
 <div class="prize"><h3>A trip home</h3><span class="when">Grand prize, drawn at Week 52</span><p>Return flights and spending money (prize details to be confirmed with Coca-Cola). Each 1,500 pts buys one entry.</p><div class="row" style="margin-top:14px"><b>${CAP.prizeEntries??0} ${(CAP.prizeEntries??0)===1?'entry':'entries'}</b><span class="sp"></span><button class="btn sm" data-redeem="prize-entry" ${bal<1500?'disabled':''}>Enter for 1,500 pts</button></div><small class="fine">No purchase necessary: free entry by mail. Skill-testing question required. Open to residents of Canada 18+.</small></div>
 <div class="card"><b>How to earn</b>${[['Open a Coke with DrinkNN','+10 per drink'],['Weekly First selfie','+50 to +200'],['Do it in its own week','2×'],['Weekly streak','+10% a week, up to +50%'],['Same First as housemates','×1.25, ×1.5 for 2+'],['Staffed event check-in','+50']].map(r=>`<div class="rw"><span>${r[0]}</span><span class="cost">${r[1]}</span></div>`).join('')}</div>
 ${CAP.redemptions?.length?`<div class="card"><b>Your rewards</b>${CAP.redemptions.map(r=>`<div class="rw"><span>${esc(r.name)}<br><small>${r.code?'Code '+esc(r.code):'Entered in the draw'}</small></span>${r.code?`<button class="btn sm ghost" data-code="${esc(r.id)}">Show</button>`:''}</div>`).join('')}</div>`:''}`;
 document.querySelectorAll('[data-redeem]').forEach(b=>b.onclick=()=>redeemCloud(b.dataset.redeem,b));const rh=$('#rwHouse');if(rh)rh.onclick=()=>{houseAsked=false;maybeAskForHouse()};
 document.querySelectorAll('[data-code]').forEach(b=>b.onclick=()=>{const r=CAP.redemptions.find(x=>x.id===b.dataset.code);if(r)showRewardCode(r)})}
const REWARDS=[
 {id:'coke-bottle',name:'Free Coca-Cola, any 500 mL',short:'a free Coke',where:'At participating stores',cost:200},
 {id:'coke-6pack',name:'Coca-Cola 6-pack',short:'a 6-pack',where:'At participating stores',cost:500},
 {id:'merch-tote',name:'Coca-Cola tote bag',short:'a tote bag',where:'Merch, shipped or picked up at an event',cost:1000},
 {id:'prize-entry',name:'Grand prize entry',short:'a grand prize entry',where:'Trip home, drawn at Week 52',cost:1500},
 {id:'merch-tee',name:'Coca-Cola T-shirt',short:'a T‑shirt',where:'Merch, shipped or picked up at an event',cost:2000}];
async function loadRedemptions(){
 if(!CAP.db||!CAP.me)return;
 try{const s=await CAP.db.collection('redemptions').where('uid','==',CAP.me).limit(100).get();
  CAP.redemptions=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.toMillis?.()??0)-(a.createdAt?.toMillis?.()??0));renderCloudRewards()}
 catch(e){console.warn('Rewards could not load',e)}}
async function redeemCloud(id,button){
 const r=REWARDS.find(x=>x.id===id);if(!r)return;
 if(!CAP.user?.verified?.()){toast('Verify your email from Me → Account first.');return}
 button.disabled=true;
 try{const{data}=await CAP.fn('redeemReward')({reward:id});
  CAP.redemptions=[{id:data.id,name:data.name,code:data.code,cost:r.cost},...(CAP.redemptions||[])];
  FX.burstFrom(button,30);
  renderCloudRewards();
  if(data.code)showRewardCode({name:data.name,code:data.code});else toast('You’re entered in the Week 52 draw. Good luck!')}
 catch(e){button.disabled=false;toast(e.message)}}
async function showRewardCode(r){
 sheet(`<span class="tag">Reward</span><h3 id="shT">${esc(r.name)}</h3><p style="margin:0;color:var(--mute)">Show this at checkout. Staff enter the code to redeem it.</p><div id="rewardQR" style="text-align:center;margin:12px 0"></div><div style="text-align:center;font:700 22px var(--f);letter-spacing:.04em;margin-bottom:14px">${esc(r.code)}</div><button class="btn" id="later">Done</button>`);
 $('#later').onclick=closeSheet;
 try{if(!window.qrcode)await loadScript('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js');const qr=window.qrcode(0,'M');qr.addData(r.code);qr.make();const t=$('#rewardQR');if(t)t.innerHTML=qr.createImgTag(5,8,'Reward code QR')}catch(e){}}
// The name on Me is a text field: saved to the profile on the server, which also updates the boards.
document.addEventListener('change', async event => {
 if (event.target.id !== 'meName') return;
 const input = event.target, status = $('#meNameStatus'), name = input.value.trim();
 if (!name) { input.value = NAMES[CAP.me] || ''; return; }
 if (name === NAMES[CAP.me]) return;
 if (status) status.textContent = 'Saving…';
 try {
  const { data } = await CAP.fn('saveProfile')({ firstName: name });
  NAMES[CAP.me] = data.firstName; CAP.profile = { ...(CAP.profile || {}), ...data }; input.value = data.firstName;
  if (status) status.textContent = 'Saved';
 } catch (error) {
  if (error.code === 'functions/demo') { NAMES[CAP.me] = name; if (status) status.textContent = 'Saved on this phone (demo)'; return; }
  if (status) status.textContent = error.message || 'Couldn’t save your name. Try again.';
 }
});
document.addEventListener('keydown', event => { if (event.target.id === 'meName' && event.key === 'Enter') event.target.blur(); });
function renderPagesRest(){
 $('#pg-me').innerHTML=`<header class="ph"><label for="meName" class="me-name-label">Your name</label><input id="meName" class="me-name" maxlength="24" autocomplete="given-name" placeholder="Type your name" value="${esc(CAP.me&&NAMES[CAP.me]||'')}"><p id="meNameStatus" role="status">${CAP.profile?.arrivalMonth?'In Canada since '+esc(new Date(CAP.profile.arrivalMonth+'-15').toLocaleDateString('en-CA',{month:'long',year:'numeric'})):'Shown to your roommates and on the boards'}</p></header>
 <div class="card"><b>Your account</b>${CAP.user&&CAP.user.provider==='firebase'&&CAP.user.isAnon()?'<div class="rw"><span>Keep your points<br><small>Add an email and password so your points and house follow you to a new phone</small></span><button class="btn sm" id="saveAcct">Add email</button></div>':'<div class="rw"><span>Email<br><small>Your points and house follow you to any phone</small></span><span class="cost ok">Saved</span></div>'}<small style="color:var(--mute)">We never ask for your permit or PR documents.</small></div>
 ${window.Capacitor?.isNativePlatform?.()?'':'<div class="card"><b>Get the app</b><div class="rw"><span>Android<br><small>Download and install the APK</small></span><a class="btn sm" href="https://github.com/lakshya16jain-ship-it/coke-experiences/releases/download/android-latest/coca-cola-experiences.apk">Download</a></div><div class="rw"><span>iPhone<br><small>In Safari, tap Share, then Add to Home Screen</small></span></div></div>'}
 ${CAP.fn?'<div class="card"><div class="rw"><span>Account<br><small>Email, password and sign out</small></span><button class="btn sm ghost" id="accountButton">Open</button></div></div>':''}<div class="card"><b>Open a Coke for 10 points</b><button class="btn" id="drinkOpening" style="margin-top:10px">Start an opening check</button></div>
 <div class="card"><b>DrinkNN: how we verify</b><div class="rw"><span>Opening sound<br><small>Listens for an opening sound during live capture</small></span></div><div class="rw"><span>Our CNN<br><small>Shows live feedback when a Coke package is detected</small></span></div><div class="rw"><span>Seal verification<br><small>Checks the same package before and after opening</small></span></div><div class="rw"><span>Risk score<br><small>Phone, timing and account signals; 30+ goes to a person, 60+ is rejected</small></span></div>
  <button class="btn ghost" id="frBtn" style="margin-top:10px">Open fraud console</button><button class="btn ghost" id="staffTickets" hidden style="margin-top:10px">Verify event tickets</button></div>
 <div class="card"><b>Privacy controls</b>
  ${[['share','Add my check-ins to hot spots','Grouped and anonymous, shown only where 10+ people checked in'],['aiOk','Let AI check my photos','Off: a person reviews them instead'],['board','Show me on the leaderboard','Off: your points stay private'],['coarse','Approximate location only','Experiences show your neighbourhood, not your exact spot'],['family','Let family see my Passport','Only through links you share']].map(t=>`<div class="rw"><span>${t[1]}<br><small>${t[2]}</small></span><button class="toggle" role="switch" data-pv="${t[0]}" aria-checked="${!!S[t[0]]}" aria-label="${t[1]}"></button></div>`).join('')}
  <div class="rw"><span>Save verified selfies to my Memories<br><small>Off: selfies are deleted after verification. Only you can see your Memories</small></span><button class="toggle" role="switch" data-pv="keepMem" aria-checked="${S.keepMem!==false}" aria-label="Save verified selfies to my Memories"></button></div></div>
 <div class="card"><b>Houses, friends and events</b>
  ${[['houseOnly','Share my posts with my house only','Off: anyone in the app sees your posts'],['sqPts','Show my points to my house','Off: your house sees only whether you finished the week'],['nudgeOk','Let my house nudge me','Off: the Nudge button is hidden for you'],['rsvpVis','Show my RSVPs to my house','Off: you still count in the total, but your name is hidden'],['liveVis','Count me in live attendance','Off: your door check-in isn’t added to the live map count']].map(t=>`<div class="rw"><span>${t[1]}<br><small>${t[2]}</small></span><button class="toggle" role="switch" data-pv="${t[0]}" aria-checked="${!!S[t[0]]}" aria-label="${t[1]}"></button></div>`).join('')}
  <div class="rw"><span>Friends<br><small>${(S.friends||[]).length?esc((S.friends||[]).length+' people. Only you can see this list'):'Add friends from their posts. Only you can see your list'}</small></span>${(S.friends||[]).length?'<button class="btn sm ghost" id="clrFr">Clear</button>':''}</div>
  <div class="rw"><span>House<br><small>${S.house?'You’re in house '+esc(S.house):'Not in a house'}</small></span>${S.house?'<button class="btn sm ghost" id="pvLeave">Leave</button>':''}</div></div>
 <div class="card"><b>Your data</b><p style="margin:4px 0 10px;color:var(--mute);font-size:14px">We keep: points, stamps, posts you choose to share, selfies you save to Memories, and photo fingerprints that stop reuse. We never ask for immigration documents and never sell data. Canadian privacy law (PIPEDA) gives you access and deletion rights.</p><button class="btn ghost" id="dlData">Download my data</button><button class="btn ghost" id="delData" style="margin-top:10px;color:#A80014">Delete my posts and account data</button></div>
 <button class="btn ghost" id="reset">Reset demo</button><p style="color:var(--mute);font-size:13px;text-align:center">BU111 Live Case #6 prototype. Not affiliated with The Coca-Cola Company</p>`;
 const accountButton=$('#accountButton');if(accountButton)accountButton.onclick=openAccount;
 $('#drinkOpening').onclick=()=>openOpeningCheck(!CAP.fn);
 if($('#cnnBtn'))$('#cnnBtn').onclick=()=>{const f=$('#file');f.accept='.zip,.json,.bin';f.multiple=true;f.removeAttribute('capture');f.onchange=async e=>{const fs=[...e.target.files];f.value='';f.multiple=false;if(!fs.length)return;$('#cnnSt').textContent='Loading…';try{const L=await cnnLoadFiles(fs);$('#cnnSt').textContent='Loaded: '+L.join(', ');toast('DrinkNN model loaded')}catch(err){$('#cnnSt').textContent='Couldn’t load: '+(err.message||'unknown');}};f.click()};
 const sa=$('#saveAcct');if(sa)sa.onclick=openAccount;
 const gs=$('#gSign');if(gs)gs.onclick=async()=>{gs.disabled=true;try{const u=await CAP.user.signIn();CAP.me=u.uid;NAMES[u.uid]=u.displayName||'';syncPlayer();renderPages();renderFeed();toast('Signed in as '+(u.displayName||'you'))}catch(e){gs.disabled=false;toast(e&&e.code==='auth/popup-blocked'?'Allow pop-ups to sign in':'Sign-in didn’t finish. Try again')}};
 $('#frBtn').onclick=()=>{tab('fraud');subscribeFraud();renderFraud()};
 const staffTickets=$('#staffTickets');
 if(CAP.fn&&CAP.user?.canEdit){
  staffTickets.onclick=openStaffTickets;
  CAP.user.canEdit().then(allowed=>{staffTickets.hidden=!allowed;}).catch(()=>{});
 }
 const cf=$('#clrFr');if(cf)cf.onclick=()=>{S.friends=[];save();renderPages();renderFeed();toast('Friends list cleared')};const pl=$('#pvLeave');if(pl)pl.onclick=()=>{leaveHouse();renderPages()};
 document.querySelectorAll('[data-pv]').forEach(b=>b.onclick=()=>{const k=b.dataset.pv;S[k]=!S[k];save();renderPages();syncSocialPrivacy(k);toast(b.getAttribute('aria-label')+(S[k]?': on':': off'))});
 $('#dlData').onclick=exportData;$('#delData').onclick=confirmDelete;
 $('#reset').onclick=()=>{try{localStorage.removeItem('cce2')}catch(e){}S={...DEF,spots:[],receipts:[],myPosts:[]};AV.x=1010;AV.y=1300;cam={x:AV.x,y:AV.y+80};hud();syncHeat();renderPages();tab('map');onboard();toast('Demo reset')};
}
function redeem(name){
 let cells='';const r=(s=>()=>(s=(s*48271)%2147483647)/2147483647)(Date.now()%9999+1);
 for(let y=0;y<21;y++)for(let x=0;x<21;x++){const f=(x<7&&y<7)||(x>13&&y<7)||(x<7&&y>13);const k=f?((x%14===0||x%14===6||y%14===0||y%14===6)||(x%14>=2&&x%14<=4&&y%14>=2&&y%14<=4)):r()<.5;cells+=`<i class="${k?'k':''}"></i>`}
 const code='COKE-'+Math.random().toString(36).slice(2,6).toUpperCase();
 sheet(`<span class="tag">Reward</span><h3 id="shT">${name}</h3><p style="margin:0;color:var(--mute)">Show this at checkout. Works once, expires in 7 days.</p><div class="qr" aria-label="Sample QR code">${cells}</div><div style="text-align:center;font:700 22px var(--f);letter-spacing:.04em;margin-bottom:14px">${code}</div><button class="btn" id="later">Done</button>`);
 $('#later').onclick=closeSheet}

async function exportData(){
 const mine=CAP.me?{posts:FEED.posts.filter(p=>p.uid===CAP.me),comments:FEED.comments.filter(c=>c.uid===CAP.me),cheers:FEED.cheers.filter(c=>c.uid===CAP.me)}:{};
 const data=JSON.stringify({exported:new Date().toISOString(),profile:{city:'Waterloo'},points:S.pts,firsts_done:S.done,streak:S.streak,draw_entries:S.entries,settings:{hot_spots:S.share,ai_photo_checks:S.aiOk,leaderboard:S.board,approximate_location:S.coarse,family_view:S.family},receipt_fingerprints:S.receipts,house:S.house||null,friends:S.friends||[],event_rsvps:S.rsvp||[],event_checkins:S.doorIn||[],memories:sortedMemories().map(item=>({week:item.week,title:item.title,saved:item.takenAt?new Date(item.takenAt).toISOString():null})),social_privacy:{posts_house_only:S.houseOnly,points_to_house:S.sqPts,allow_nudges:S.nudgeOk,rsvps_to_house:S.rsvpVis,count_in_live_attendance:S.liveVis},...mine},null,2);
 const blob=new Blob([data],{type:'application/json'});
 if(CAP.dl){try{await CAP.dl.save({filename:'my-coca-cola-experiences-data.json',data:blob});toast('Your data was saved');return}catch(e){}}
 sheet(`<span class="tag">Your data</span><h3 id="shT">Everything we hold about you</h3><pre style="max-height:300px;overflow:auto;background:var(--mist);border-radius:12px;padding:12px;font-size:12px">${esc(data)}</pre><button class="btn" id="cp">Copy</button>`);
 $('#cp').onclick=()=>navigator.clipboard?.writeText(data).then(()=>toast('Copied'),()=>toast('Copy blocked in this view'))}
function confirmDelete(){
 sheet(`<span class="tag">Delete</span><h3 id="shT">Delete your data?</h3><p style="margin:0 0 14px">This removes your posts, comments, cheers, Memories, leaderboard entry, house membership, RSVPs and points from the app. It can’t be undone.</p><button class="btn" id="yes" style="background:#A80014">Delete everything</button><button class="btn ghost" id="later" style="margin-top:10px">Keep my data</button>`);
 $('#later').onclick=closeSheet;
 $('#yes').onclick=async()=>{$('#yes').disabled=true;$('#yes').textContent='Deleting…';
  if(CAP.db&&CAP.me){const db=CAP.db,me=CAP.me;const jobs=[...FEED.posts.filter(p=>p.uid===me).map(p=>db.doc(p._path||'posts/'+p.id).delete()),...FEED.comments.filter(c=>c.uid===me).map(c=>db.doc('comments/'+c.id).delete()),...FEED.cheers.filter(c=>c.uid===me).map(c=>db.doc('cheers/'+c.id).delete()),db.doc('players/'+me).delete(),CAP.fn?CAP.fn('deleteMemories')({week:'all'}).then(()=>{for(const item of MEM.items.values())if(item.photo)URL.revokeObjectURL(item.photo);MEM.items.clear()}):null,...SOC.members.filter(m=>m.uid===me).map(m=>db.doc('houseMembers/'+m.id).delete()),...SOC.rsvps.filter(r=>r.uid===me).map(r=>db.doc('rsvps/'+r.id).delete())];await Promise.allSettled(jobs)}
  try{localStorage.removeItem('cce2')}catch(e){}S={...DEF,spots:[],receipts:[],myPosts:[]};lastSync='';hud();closeSheet();renderPages();tab('map');onboard();toast('Your data was deleted')}}

// ---------- tabs ----------
function tab(t){document.querySelectorAll('nav button').forEach(b=>{if(b.dataset.tab===t)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 const was=document.querySelector('.page.show')?.id;
 document.querySelectorAll('.page').forEach(p=>p.classList.toggle('show',p.id==='pg-'+t));
 if(was!=='pg-'+t)FX.page($('#pg-'+t));
 if(t==='map'&&CAP.map)setTimeout(()=>CAP.map.invalidateSize(),60);if(t==='fraud'){document.querySelector('nav button[data-tab=me]').setAttribute('aria-current','page')}if(t==='events'){document.querySelector('nav button[data-tab=map]').setAttribute('aria-current','page');renderEvents()}closeSheet()}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>tab(b.dataset.tab));

// ---------- onboarding ----------
function onboard() {
  const panel = $('#onb');
  panel.style.display = 'flex';
  panel.innerHTML = '<div class="logo">Coca-Cola Experiences</div><h2>Make a first this week.</h2><p>Try a new Canadian experience and collect a Passport stamp.</p><button class="btn" id="welcomeContinue">Explore the app</button><a href="about.html" style="color:inherit">How it works</a>';
  $('#welcomeContinue').onclick = () => { panel.style.display = 'none'; S.onb = false; save(); };
}


// ---------- houses + friends ----------
const SOC={houses:[],members:[],rsvps:[],ok:false};
const did=s=>String(s).replace(/[^A-Za-z0-9_\-.~:@+]/g,'_');
let pendingCode='';
function subscribeSocial(){const db=CAP.db;if(!db)return;
 const on=(q,k)=>q.onSnapshot(s=>{SOC[k]=s.docs.map(d=>({id:d.id,...d.data()}));SOC.ok=true;names(SOC[k].map(o=>o.uid));
  // Membership lives on the server, so the house follows the account to any phone.
  if(k==='members'&&CAP.me){const mine=SOC.members.find(m=>m.uid===CAP.me)?.code||'';if(mine!==S.house){S.house=mine;save();renderPages()}watchPool();SOC.membersLoaded=true}
  renderFeed();renderEvents();if(EVS.open&&document.querySelector('#sheetBody [data-evsheet]'))drawEvSheet()},()=>{});
 on(db.collection('houses').limit(500),'houses');on(db.collection('leaders').orderBy('points','desc').limit(200),'leaders');on(db.collection('houseMembers').limit(2000),'members');on(db.collection('rsvps').limit(2000),'rsvps')}
const memberPriv=()=>({nudge:!!S.nudgeOk,hidePts:!S.sqPts});
async function syncSocialPrivacy(k){if(!CAP.db||!CAP.me)return;const db=CAP.db;
 try{if((k==='nudgeOk'||k==='sqPts')&&S.house)await db.doc('houseMembers/'+did(S.house+'__'+CAP.me)).set({code:S.house,uid:CAP.me,ts:Date.now(),...memberPriv()});
  if(k==='rsvpVis'||k==='liveVis')for(const eid of S.rsvp||[])await db.doc('rsvps/'+did(eid+'__'+CAP.me)).set({eid,uid:CAP.me,in:!!S.liveVis&&(S.doorIn||[]).includes(eid),hidden:!S.rsvpVis,ts:Date.now()});
  if(k==='houseOnly')toast(S.houseOnly?(S.house?'New posts go to your house only':'Join a house first. Until then posts stay public'):'New posts are visible to everyone')}catch(e){}}
const genCode=()=>Array.from({length:6},()=>'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random()*31)]).join('');
const houseOf=c=>SOC.houses.find(s=>s.id===c);
const membersOf=c=>{const L=SOC.members.filter(m=>m.code===c);if(CAP.me&&S.house===c&&!L.some(m=>m.uid===CAP.me))L.push({uid:CAP.me,code:c});return L};
function statOf(uid){if(uid===CAP.me)return{pts:S.pts,done:S.done,wk:S.weekDone?S.week:0,streak:S.streak};const p=FEED.players.find(r=>r.uid===uid)||{};return{pts:+p.pts||0,done:+p.done||0,wk:+p.wk||0,streak:+p.streak||0}}
function friendSet(){const f=new Set(S.friends||[]);if(S.house)for(const m of membersOf(S.house))f.add(m.uid);f.delete(CAP.me);return f}
// House houses: create, join and leave go through the API, which owns membership and the shared points pool.
async function houseCall(name,data,busy){
 if(!CAP.fn||!CAP.me)return toast('Sign in first');
 if(!CAP.user?.verified?.())return toast('Verify your email from Me → Account first');
 if(busy)busy.disabled=true;
 try{return (await CAP.fn(name)({...data,privacy:memberPriv()})).data}
 catch(e){toast(e.message);return null}
 finally{if(busy)busy.disabled=false}}
// Onboarding: the house is the point of the app, so anyone without one is asked straight after sign-in.
let houseAsked=false;
// Nothing is asked on launch: the house screen opens only when the player taps a house button.
function maybeAskForHouse(){if(houseAsked||!CAP.me||S.house)return;houseAsked=true;showHouseGate()}
// Profile: first name and self-declared arrival month. Nothing else is asked.
async function loadProfile(){
 if(!CAP.db||!CAP.me)return;
 try{const d=await CAP.db.doc('profiles/'+CAP.me).get();CAP.profile=d.exists&&d.get('firstName')?d.data():null;if(CAP.profile)NAMES[CAP.me]=CAP.profile.firstName}catch(e){CAP.profile=null}
 CAP.profileLoaded=true}
function showProfileGate(){
 const gate=$('#onb');setAccountGate(true);
 const now=new Date(),max=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0'),p=CAP.profile||{};
 gate.innerHTML=`<section class="account-panel"><strong class="account-brand">Coca-Cola Experiences</strong><h1>Tell us about you</h1>
  <p>Just two things. Your first name shows to your roommates and on the boards. We never ask for immigration documents.</p>
  <form id="profileForm">
   <label for="pfName">First name</label><input id="pfName" required maxlength="24" autocomplete="given-name" value="${esc(p.firstName||'')}">
   <label for="pfArrival">When did you arrive in Canada?</label><input id="pfArrival" type="month" required max="${max}" min="2020-01" value="${esc(p.arrivalMonth||'')}">
   <button class="btn" type="submit">Continue</button><p role="status" id="pfStatus"></p>
  </form></section>`;
 FX.stagger(gate.querySelector('.account-panel').children,{y:24,gap:.07,delay:.05});
 $('#profileForm').onsubmit=async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;$('#pfStatus').textContent='Saving…';
  try{const{data}=await CAP.fn('saveProfile')({firstName:$('#pfName').value,arrivalMonth:$('#pfArrival').value});
   CAP.profile=data;NAMES[CAP.me]=data.firstName;houseAsked=false;
   if(S.house){setAccountGate(false);renderPages();renderFeed()}else{houseAsked=true;showHouseGate()}}
  catch(err){$('#pfStatus').textContent=err.message;b.disabled=false}}}
function showHouseGate(){
 const gate=$('#onb');setAccountGate(true);
 const verified=CAP.user?.verified?.();
 gate.innerHTML=`<section class="account-panel"><strong class="account-brand">Coca-Cola Experiences</strong><h1>Who do you live with?</h1>
  <p>Roommates play as one house (2 to 8 people). Do Firsts together, earn house points and climb the House vs House boards.</p>
  ${verified?`<form id="houseJoin"><label for="houseCode">Got a code from your House Captain?</label><input id="houseCode" maxlength="8" autocapitalize="characters" autocomplete="off" value="${esc(pendingCode)}" placeholder="6-letter code" style="text-transform:uppercase;letter-spacing:.1em"><button class="btn" type="submit">Join my house</button></form>
  <form id="houseNew"><label for="houseName">First one here? Start your house and become House Captain</label><input id="houseName" maxlength="32" placeholder="e.g. Elm St house" autocomplete="off"><button class="btn ghost" type="submit">Start a house</button></form>`
  :`<p role="status" id="houseStatus">Verify your email first. Open the link we sent you, then come back.</p><button class="btn" id="houseVerified" type="button">I’ve verified my email</button>`}
  <button class="btn ghost" id="houseLater" type="button">Not now, I’ll play solo</button></section>`;
 FX.stagger(gate.querySelector('.account-panel').children,{y:24,gap:.07,delay:.05});
 const done=()=>{setAccountGate(false);FX.stagger([$('header.home'),$('#weekCard'),$('nav')],{y:18,gap:.06})};
 $('#houseLater').onclick=done;
 const hv=$('#houseVerified');if(hv)hv.onclick=async()=>{hv.disabled=true;try{if(await CAP.user.refreshEmail())location.reload();else{$('#houseStatus').textContent='Not verified yet. Open the link in your email first.';hv.disabled=false}}catch(e){$('#houseStatus').textContent=e.message;hv.disabled=false}};
 const hj=$('#houseJoin');if(hj)hj.onsubmit=async e=>{e.preventDefault();const r=await joinHouse($('#houseCode').value,e.submitter);if(r)done()};
 const hn=$('#houseNew');if(hn)hn.onsubmit=async e=>{e.preventDefault();const r=await createHouse($('#houseName').value,e.submitter);if(r){done();inviteHousemates()}}}
async function inviteHousemates(){
 const sq=houseOf(S.house),code=S.house;if(!code)return;
 const link=(window.CCE_API_BASE||location.origin)+'/#house='+code;
 sheet(`<span class="tag">Your house</span><h3 id="shT">${esc(sq?.name||'Your house')}</h3><p style="margin:0;color:var(--mute)">Housemates scan this or enter the code after they sign up. 2 to 8 roommates share one house.</p>
  <div id="houseQR" style="text-align:center;margin:14px 0"></div><div style="text-align:center;font:800 34px var(--f);letter-spacing:.14em;margin-bottom:14px">${esc(code)}</div>
  <button class="btn" id="houseShare">Share invite</button><button class="btn ghost" id="later" style="margin-top:10px">Done</button>`);
 $('#later').onclick=closeSheet;
 $('#houseShare').onclick=async()=>{const text=`Join our house on Coca-Cola Experiences: code ${code}. ${link}`;
  try{if(navigator.share){await navigator.share({title:'Join our house',text,url:link});return}}catch(e){if(e?.name==='AbortError')return}
  navigator.clipboard?.writeText(text).then(()=>toast('Invite copied'),()=>toast('Your code is '+code))};
 try{if(!window.qrcode)await loadScript('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js');const qr=window.qrcode(0,'M');qr.addData(link);qr.make();const t=$('#houseQR');if(t)t.innerHTML=qr.createImgTag(5,8,'House invite QR code')}catch(e){}}
function setHouse(code){S.house=code||'';pendingCode='';save();watchPool();renderFeed();renderPages();hud()}

// Home-screen house card: who lives here, who has done this week's First, and the shared pot.
const doneThisWeek=uid=>{const wk=CAP.activeWeek;if(!wk)return false;if(uid===CAP.me)return !!CAP.stamps?.has(wk);const p=FEED.players.find(r=>r.uid===uid);return +p?.wk===wk};
function renderHouseCard(){
 const card=$('#houseCard');if(!card)return;
 if(!CAP.me){card.hidden=true;return}
 card.hidden=false;
 const sq=S.house&&houseOf(S.house);
 if(!S.house){
  card.className='house-card empty';card.setAttribute('aria-label','Set up your house');
  card.innerHTML='<span class="hc-top"><b class="hc-name">Set up your house</b></span><span class="hc-line"><b>Everyone you live with, one points pot.</b> Join with a housemate’s code or start your house.</span>';
  card.onclick=()=>{houseAsked=false;maybeAskForHouse()};return}
 const ms=membersOf(S.house),done=ms.filter(m=>doneThisWeek(m.uid)),pot=CAP.verifiedBalance??0;
 const order=[...done,...ms.filter(m=>!done.includes(m))];
 const next=REWARDS.find(r=>r.id!=='prize-entry'&&r.cost>pot);
 const wk=CAP.activeWeek,first=wk&&firstForWeek(wk);
 const status=ms.length<2?'<b>Just you so far.</b> Invite your housemates to fill the pot faster.'
  :`<b>${done.length} of ${ms.length}</b> did ${first?esc(first):'this week’s First'}${next?` · ${fmt(next.cost-pot)} pts to ${esc(next.short)}`:''}`;
 card.className='house-card';card.setAttribute('aria-label',`${sq?.name||'Your house'}: ${fmt(pot)} points in the pot`);
 card.innerHTML=`<span class="hc-top"><b class="hc-name">${esc(sq?.name||'Your house')}</b><span class="hc-pot"><b id="hcPot">${fmt(hud.shown??pot)}</b><small>pts in the pot</small></span></span>
  <span class="hc-faces">${order.slice(0,8).map(m=>{const nm=m.uid===CAP.me?(NAMES[CAP.me]||'You'):nameOf(m);return`<span class="hc-face ${doneThisWeek(m.uid)?'done':''}" title="${esc(nm)}">${esc(initials(nm))}</span>`}).join('')}${ms.length<2?'<span class="hc-face add" aria-hidden="true">+</span>':''}</span>
  <span class="hc-line">${status}</span>`;
 card.onclick=()=>{if(ms.length<2)return inviteHousemates();FEED.mode='house';tab('feed');renderFeed()}}

// Ranks: House vs House across Canada (server-kept totals), next to personal ranks.
const RANK_SCOPES=[['national','Canada'],['me','Personal']];
function houseRanksHTML(){
 const scope=FEED.rankScope==='me'?'me':'national';
 const seg=`<div class="seg rank-seg" role="group" aria-label="Board">${RANK_SCOPES.map(([k,l])=>`<button data-scope="${k}" aria-pressed="${scope===k}">${l}</button>`).join('')}</div>`;
 const count=c=>(SOC.houses.find(h=>h.id===c)?.members)||SOC.members.filter(m=>m.code===c).length||(c===S.house?1:0);
 if(scope==='me'){
  const rows=(SOC.leaders||[]).filter(r=>(r.points??0)>0).sort((a,b)=>(b.points??0)-(a.points??0));
  const mine=rows.findIndex(r=>r.id===CAP.me);
  return`${seg}<div class="card lb"><b>Top players</b>${rows.length?rows.slice(0,25).map((r,i)=>`<div class="rw ${r.id===CAP.me?'me':''}"><span class="n">${i+1}</span><span class="av" style="width:32px;height:32px;font-size:13px">${esc(initials(r.firstName||'?'))}</span><div><b>${esc(r.id===CAP.me?'You':r.firstName||'Player')}</b></div><span class="cost">${esc(fmt(r.points??0))}</span></div>`).join(''):'<div class="empty">No one has earned points yet. Your first First puts you on the board.</div>'}${mine>24?`<div class="rw me"><span class="n">${mine+1}</span><div><b>You</b></div><span class="cost">${fmt(rows[mine].points)}</span></div>`:''}</div>`}
 const label='Canada';
 const houses=SOC.houses.filter(h=>(h.earned??0)>0||h.id===S.house).sort((a,b)=>(b.earned??0)-(a.earned??0));
 return`${seg}<div class="card lb"><b>Top houses: ${esc(label)}</b>${houses.length?houses.slice(0,25).map((h,i)=>`<div class="rw ${h.id===S.house?'me':''}"><span class="n">${i+1}</span><span class="av" style="width:32px;height:32px;font-size:13px">${esc(initials(h.name||'House'))}</span><div><b>${esc(h.name||'House')}</b><small>${count(h.id)?count(h.id)+' '+(count(h.id)===1?'roommate':'roommates'):''}</small></div><span class="cost">${esc(fmt(h.earned??0))}</span></div>`).join(''):'<div class="empty">No houses on this board yet. Earn points as a house to get on it.</div>'}</div>
 <div class="card"><b>Bring your whole house</b><p style="margin:4px 0 10px;color:var(--mute)">Every roommate who joins adds to the same pot and climbs the board with you.</p><button class="btn ghost" id="inv">Invite roommates</button></div>`}

// ?demo=house: a sample house for screenshots and presenting, with no sign-in or backend.
function startHouseDemo(){
 const wk=demoCampaignWeek();
 Object.assign(CAP,{fn:()=>async()=>{const e=new Error('Demo mode: nothing is saved. Sign in to the real app to do this.');e.code='functions/demo';throw e},user:{verified:()=>true,provider:'demo',isAnon:()=>false},me:'demo-you',activeWeek:wk,stamps:new Set([...Array(wk).keys()].map(i=>i+1).filter(n=>n%3!==2)),personal:0,streak:3});
 Object.assign(NAMES,{'demo-you':'Aarav','demo-priya':'Priya','demo-rohan':'Rohan','demo-ananya':'Ananya','demo-kabir':'Kabir'});
 Object.assign(CAP,{profile:{firstName:'Aarav',arrivalMonth:'2026-08',campus:'sheridan-davis',city:'Waterloo'},profileLoaded:true});
 const house=[['demo-you',420],['demo-priya',510],['demo-rohan',180],['demo-ananya',250],['demo-kabir',0]];
 SOC.houses=[{id:'ELM42K',code:'ELM42K',name:'Elm St house',captain:'demo-priya',campus:'sheridan-davis',city:'Waterloo',members:5,earned:1360},
  {id:'DUN7QX',name:'Dundas co-op',campus:'humber-north',city:'Toronto',members:6,earned:1820},
  {id:'KNG3PL',name:'King St basement crew',campus:'sheridan-davis',city:'Waterloo',members:4,earned:940},
  {id:'QNS8RT',name:'Queen St six',campus:'tmu',city:'Toronto',members:6,earned:610},
  {id:'MNR4TV',name:'Main St flat',campus:'uw',city:'Waterloo',members:3,earned:1105}];
 SOC.leaders=[{id:'demo-priya',firstName:'Priya',campus:'sheridan-davis',points:510},{id:'demo-you',firstName:'Aarav',campus:'sheridan-davis',points:420},{id:'demo-ananya',firstName:'Ananya',campus:'sheridan-davis',points:250},{id:'demo-rohan',firstName:'Rohan',campus:'sheridan-davis',points:180},{id:'demo-meera',firstName:'Meera',campus:'humber-north',points:640},{id:'demo-arjun',firstName:'Arjun',campus:'tmu',points:390}];
 SOC.members=house.map(([uid])=>({id:'ELM42K__'+uid,code:'ELM42K',uid,nudge:true}));SOC.membersLoaded=true;SOC.ok=true;
 FEED.players=[{uid:'demo-priya',wk,pts:510,done:wk-1},{uid:'demo-rohan',wk:wk-1,pts:180,done:wk-3},{uid:'demo-ananya',wk,pts:250,done:wk-2},{uid:'demo-kabir',wk:0,pts:0,done:2}];
 FEED.status='ok';houseAsked=true;S.house='ELM42K';MEM.loaded=true;
 for(const [w,photo] of [[1,'seed/hug.jpg'],[4,'seed/clink.jpg'],[7,'seed/sign.jpg'],[10,'moment.jpg']])MEM.items.set(w,{week:w,title:firstForWeek(w),takenAt:Date.now()-(wk-w)*6048e5,photo});
 CAP.pool={earned:1360,spent:0,prizeEntries:0,contributions:Object.fromEntries(house)};
 document.body.classList.add('demo');setAccountGate(false);$('#evBtn').onclick=()=>tab('events');updateBalance();hud();renderPages();renderFeed();renderEvents();renderHouseCard();startStreetMap();
 }
async function createHouse(name,busy){
 name=String(name||'').trim().slice(0,32);if(!name)return toast('Give your house a name');
 const r=await houseCall('createHouse',{name},busy);if(!r)return;
 setHouse(r.code);FX.burst(undefined,undefined,30);toast('House started. Share code '+r.code+' with your housemates');return r}
async function joinHouse(raw,busy){
 const code=String(raw||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
 if(code.length!==6)return toast('Enter the 6-character house code');
 if(code===S.house)return toast('You’re already in this house');
 const r=await houseCall('joinHouse',{code},busy);if(!r)return;
 setHouse(r.code);FX.burst(undefined,undefined,30);toast('You joined '+r.name+(r.moved?'. Your '+fmt(r.moved)+' pts went into the house pot':''));return r}
async function leaveHouse(quiet){
 const r=await houseCall('leaveHouse',{});if(!r)return;
 setHouse('');if(!quiet)toast('You left the house. Points you earned stay with them')}
function toggleFriend(uid){S.friends=S.friends||[];const i=S.friends.indexOf(uid);if(i>=0)S.friends.splice(i,1);else S.friends.push(uid);save();renderFeed();toast(i>=0?'Removed from friends':'Added to friends')}
function houseHTML(){
 if(FEED.status==='off')return`<div class="empty">Sign in to join your house. Your own Firsts still count.</div>`;
 const sq=S.house&&houseOf(S.house);
 if(!sq){return`<div class="card"><b>Play as a house</b><p style="margin:4px 0 12px;color:var(--mute)">2 to 8 roommates, one house. Do Firsts together for house bonuses and climb the House vs House boards. You can also play solo.</p>
  <label class="lbl" for="sqName">Start your house (you become House Captain)</label><div class="inrow"><input id="sqName" maxlength="32" placeholder="Elm St house"><button class="btn sm" id="sqNew">Start</button></div>
  <label class="lbl" for="sqCode" style="margin-top:16px">Have a code?</label><div class="inrow"><input id="sqCode" maxlength="8" placeholder="6-letter code" value="${esc(pendingCode)}" autocapitalize="characters" style="text-transform:uppercase;letter-spacing:.08em"><button class="btn sm" id="sqJoin">Join</button></div></div>
  ${SOC.houses.some(s=>s.sample)?`<p class="sample" style="text-align:center">Try the sample house code DESI26</p>`:''}`}
 const ms=membersOf(sq.id).map(m=>({...m,st:statOf(m.uid)})).sort((a,b)=>doneThisWeek(b.uid)-doneThisWeek(a.uid)||(CAP.pool?.contributions?.[b.uid]??0)-(CAP.pool?.contributions?.[a.uid]??0));
 const n=ms.length,doneN=ms.filter(m=>doneThisWeek(m.uid)).length,streak=n?Math.min(...ms.map(m=>doneThisWeek(m.uid)?m.st.streak:Math.max(0,m.st.streak-1))):0;
 return`<div class="house"><div class="sqhd"><b class="wide">This week</b><div class="sqcode" title="House code"><b>${esc(sq.id)}</b></div></div>
  <div class="bar"><i style="width:${n?doneN/n*100:0}%"></i></div><small style="color:#DCD3D4">${doneN} of ${n} finished Week ${CAP.activeWeek||S.week}: ${esc(firstForWeek(CAP.activeWeek||S.week)||PINS[0].name)}</small>
  <div class="sqstats"><span><b>${(()=>{const nx=REWARDS.find(r=>r.id!=='prize-entry'&&r.cost>(CAP.verifiedBalance??0));return nx?fmt(nx.cost-(CAP.verifiedBalance??0)):'All'})()}</b>${(()=>{const nx=REWARDS.find(r=>r.id!=='prize-entry'&&r.cost>(CAP.verifiedBalance??0));return nx?'pts to '+esc(nx.short):'rewards unlocked'})()}</span><span><b>${fmt(CAP.verifiedBalance??0)}</b>House pot</span><span><b>${n} of 8</b>Roommates</span></div></div>
 <div class="card">${ms.map(m=>{const me=m.uid===CAP.me,nm=me?'You':nameOf(m),ok=doneThisWeek(m.uid);return`<div class="rw"><span class="av${ok?' done':''}">${esc(initials(me?(NAMES[CAP.me]||'You'):nm))}</span><div><b>${esc(nm)}${sq.captain===m.uid?' <span class="captain">House Captain</span>':''}</b><small class="${ok?'ok':''}">${ok?'Week '+(CAP.activeWeek||S.week)+' done':'Not done this week'}</small></div><span class="sp"></span>${!me&&!ok&&m.nudge!==false?`<button class="btn sm ghost" data-nudge="${esc(m.uid)}">Nudge</button>`:`<span class="cost">${m.hidePts&&!me?'Points hidden':esc(fmt(CAP.pool?.contributions?.[m.uid]??0))+' pts in'}</span>`}</div>`}).join('')}</div>
 <div class="row" style="gap:10px">${n<2?'<p class="note-card">Houses count from 2 roommates. Invite yours to start earning house bonuses.</p>':''}<button class="btn ghost" id="sqCopy">Invite roommates</button><button class="btn ghost" id="sqLeave">Leave house</button></div>`}
function wireHouse(pg){
 const nb=pg.querySelector('#sqNew');if(nb)nb.onclick=()=>createHouse($('#sqName').value);
 const jb=pg.querySelector('#sqJoin');if(jb)jb.onclick=()=>joinHouse($('#sqCode').value);
 const sc=pg.querySelector('#sqCode');if(sc)sc.onkeydown=e=>{if(e.key==='Enter')joinHouse(sc.value)};
 const cp=pg.querySelector('#sqCopy');if(cp)cp.onclick=inviteHousemates;
 const lv=pg.querySelector('#sqLeave');if(lv)lv.onclick=()=>leaveHouse();
 pg.querySelectorAll('[data-nudge]').forEach(b=>b.onclick=()=>{const m=SOC.members.find(x=>x.uid===b.dataset.nudge)||{uid:b.dataset.nudge};const msg=`Hey ${nameOf(m).split(' ')[0]}, our house needs you for Week ${S.week}: ${PINS[0].name} at ${PINS[0].where}. Let’s go together?`;navigator.clipboard?.writeText(msg).then(()=>toast('Nudge copied. Send it in your group chat'),()=>toast('Copy blocked in this view'))})}
function togetherBonus(){
 if(!S.house||S.togetherWk===S.week)return null;
 const mates=membersOf(S.house).filter(m=>m.uid!==CAP.me&&statOf(m.uid).wk===S.week);
 if(!mates.length)return null;S.togetherWk=S.week;S.pts+=25;save();hud();
 return mates.map(m=>nameOf(m).split(' ')[0])}

// ---------- events ----------
const HR=3600e3;
function at(dd,h,m){const d=new Date();d.setDate(d.getDate()+dd);d.setHours(h,m||0,0,0);return +d}
const T0=Date.now();
let EVENTS=[
 {id:'e-cricket',pin:'h1',title:'Cricket watch party',start:T0-40*60e3,dur:3.5*HR,cap:80,going:36,here:29,pts:50,what:'Same match, same Coke. Big screen, chai and cold drinks. Bring someone from your house.'},
 {id:'e-skate',pin:'h2',title:'Bhangra skate night',start:at(1,20),dur:3*HR,cap:120,going:59,here:0,pts:50,what:'Skates to borrow, music on, first-timers welcome. Volunteers teach you to stop before the boards.'},
 {id:'e-friendsgiving',pin:'h3',title:'Desi Friendsgiving potluck',start:at(3,18,30),dur:3*HR,cap:40,going:37,here:0,pts:50,what:'Bring one dish from home, try a turkey for the first time. Coca-Cola and plates provided.'},
 {id:'e-jobs',pin:'h4',title:'Newcomer jobs and chai night',start:at(6,18),dur:2*HR,cap:150,going:22,here:0,pts:50,what:'Meet local employers hiring part-time and co-op roles. Resume tips from students who arrived last year.'}];
const pinOf=e=>PINS.find(p=>p.id===e.pin);
for(const e of EVENTS){const p=pinOf(e);if(p){e.where=p.where;p.ev=e.id}}
const isLive=e=>Date.now()>=e.start&&Date.now()<e.start+e.dur;
const isOver=e=>Date.now()>=e.start+e.dur;
const tfmt=t=>new Date(t).toLocaleTimeString('en-CA',{hour:'numeric',minute:'2-digit'}).replace(/\./g,'');
function whenOf(e){if(isLive(e))return'Live now until '+tfmt(e.start+e.dur);const d=new Date(e.start),days=Math.round((new Date(d).setHours(0,0,0,0)-new Date().setHours(0,0,0,0))/864e5);
 return(days===0?'Today':days===1?'Tomorrow':d.toLocaleDateString('en-CA',{weekday:'long'}))+' at '+tfmt(e.start)}
const mineRsvp=e=>(S.rsvp||[]).includes(e.id);
const rsvpsOf=e=>SOC.rsvps.filter(r=>r.eid===e.id&&r.uid!==CAP.me);
const goingOf=e=>e.going+rsvpsOf(e).length+(mineRsvp(e)?1:0);
const hereOf=e=>e.here+rsvpsOf(e).filter(r=>r.in).length+((S.doorIn||[]).includes(e.id)?1:0);
function houseGoing(e){if(!S.house)return[];const ids=new Set(membersOf(S.house).map(m=>m.uid));return rsvpsOf(e).filter(r=>ids.has(r.uid)&&!r.hidden)}
for(const e of EVENTS){const p=pinOf(e);if(p){Object.defineProperty(p,'when',{get:()=>whenOf(e),configurable:true});Object.defineProperty(p,'going',{get:()=>goingOf(e),configurable:true})}}
const EVS={mode:'up',open:null};
function avs(list){return list.length?`<span class="avs">${list.slice(0,4).map(r=>`<span class="av" title="${esc(nameOf(r))}">${esc(initials(nameOf(r)))}</span>`).join('')}</span>`:''}
function renderEvents(){
 const pg=$('#pg-events');if(!pg)return;
 const L=EVENTS.filter(e=>!isOver(e)&&(EVS.mode==='up'||mineRsvp(e))).sort((a,b)=>a.start-b.start);
 const nMine=EVENTS.filter(e=>mineRsvp(e)&&!isOver(e)).length;
 pg.innerHTML=`<header class="ph"><h2>Events</h2><p>Meet other newcomers in person. RSVP, then check in at the door for +50.</p>
 <div class="seg" role="group" aria-label="Events view"><button data-evm="up" aria-pressed="${EVS.mode==='up'}">Upcoming</button><button data-evm="mine" aria-pressed="${EVS.mode==='mine'}">Going (${nMine})</button></div></header>
 ${L.length?'<div class="list">'+L.map(e=>{const d=new Date(e.start),g=goingOf(e),sqg=houseGoing(e),live=isLive(e);return`<button class="ev ${live?'ev-live':''}" data-ev="${e.id}"><span class="stub"><small>${d.toLocaleDateString('en-CA',{weekday:'short'}).replace('.','')}</small><b>${live?'Live':d.getDate()}</b></span><span class="body"><b>${esc(e.title)}</b><small>${esc(whenOf(e))}</small><small>${esc(e.where)}</small><span class="meta">${live?`<span class="live-b">${hereOf(e)} here now</span>`:`<span class="capbar"><i style="width:${Math.min(100,g/e.cap*100)}%"></i></span><span>${g>=e.cap?'Full, waitlist open':g+' going'}</span>`}${avs(sqg)}${mineRsvp(e)?'<span class="mine-b">You’re going</span>':''}</span></span></button>`}).join('')+'</div>':`<div class="empty">${EVS.mode==='mine'?'You haven’t RSVP’d to anything yet. Pick an event from Upcoming.':'No events this week. New ones go up every Monday.'}</div>`}`;
 pg.querySelectorAll('[data-evm]').forEach(b=>b.onclick=()=>{EVS.mode=b.dataset.evm;renderEvents()});
 pg.querySelectorAll('[data-ev]').forEach(b=>b.onclick=()=>openEvent(EVENTS.find(e=>e.id===b.dataset.ev)))}
function openEvent(e){EVS.open=e;drawEvSheet()}
function drawEvSheet(){
 const e=EVS.open;if(!e)return;const p=pinOf(e),live=isLive(e),mine=mineRsvp(e),inDoor=(S.doorIn||[]).includes(e.id),g=goingOf(e),full=g>=e.cap&&!mine,sqg=houseGoing(e);
 const near=p&&dist(p)<=RANGE;
 let main;
 if(inDoor)main='<button class="btn" disabled>Checked in. +'+e.pts+' pts added</button>';
 else if(mine&&live)main=(near||CAP.fn)?'<button class="btn" id="evDoor">Check in at the door</button>':'<button class="btn" id="evWalk">Walk there to check in</button>';
 else if(mine)main='<button class="btn ghost" id="evCancel">Cancel my RSVP</button>';
 else main=`<button class="btn" id="evGo">${full?'Join the waitlist':'I’m going'}</button>`;
 sheet(`<span class="tag purple" data-evsheet>${live?'Happening now':'Event'}</span><h3 id="shT">${esc(e.title)}</h3><div style="color:var(--mute)">${esc(e.where)}</div>
 <div class="facts"><span><b>${esc(whenOf(e))}</b></span><span><b>${live?hereOf(e)+' here':g+' of '+e.cap}</b>${live?'':' going'}</span><span><b>+${e.pts}</b> pts at the door</span></div>
 <p style="margin:0 0 12px">${esc(e.what)}</p>
 ${sqg.length?`<div class="row" style="margin:0 0 14px;gap:10px">${avs(sqg)}<small style="color:var(--mute)">${esc(sqg.map(r=>nameOf(r).split(' ')[0]).join(' and '))} from your house ${sqg.length===1?'is':'are'} going</small></div>`:''}
 ${mine&&!live&&!inDoor?'<p class="ok" style="margin:0 0 12px">You’re going. Check in at the door when it starts.</p>':''}
 ${main}<div class="row" style="gap:10px;margin-top:10px"><button class="btn ghost" id="evCal">Remind me</button>${p?'<button class="btn ghost" id="evMap">Show on map</button>':''}</div>`);
 const b=id=>$('#'+id);
 if(b('evGo'))b('evGo').onclick=()=>rsvp(e,true);
 if(b('evCancel'))b('evCancel').onclick=()=>rsvp(e,false);
 if(b('evWalk'))b('evWalk').onclick=()=>{EVS.open=null;walkTo(p)};
 if(b('evDoor'))b('evDoor').onclick=()=>doorTicket(e);
 b('evCal').onclick=()=>calendar(e);
 if(p)b('evMap').onclick=()=>{EVS.open=null;closeSheet();tab('map');cam.x=p.x;cam.y=p.y+80}}
function walkTo(p){closeSheet();const d=dist(p);if(d<=RANGE)return;const k=(d-RANGE*.6)/d;tab('map');tgt={x:AV.x+(p.x-AV.x)*k,y:AV.y+(p.y-AV.y)*k,pin:p};cam.x=AV.x;cam.y=AV.y+80;toast('Walking… keep the app open')}
async function rsvp(e,yes){
 S.rsvp=(S.rsvp||[]).filter(x=>x!==e.id);if(yes)S.rsvp.push(e.id);save();
 if(CAP.db&&CAP.me){const ref=CAP.db.doc('rsvps/'+did(e.id+'__'+CAP.me));try{yes?await ref.set({eid:e.id,uid:CAP.me,in:false,hidden:!S.rsvpVis,ts:Date.now()}):await ref.delete()}catch(err){}}
 toast(yes?(goingOf(e)>e.cap?'You’re on the waitlist. We’ll text you if a spot opens':'You’re going. Check in at the door for +'+e.pts):'RSVP cancelled');
 drawEvSheet();renderEvents()}
function qrCells(seed){let cells='';const r=(s=>()=>(s=(s*48271)%2147483647)/2147483647)(seed%2147483646+1);
 for(let y=0;y<21;y++)for(let x=0;x<21;x++){const f=(x<7&&y<7)||(x>13&&y<7)||(x<7&&y>13);const k=f?((x%14===0||x%14===6||y%14===0||y%14===6)||(x%14>=2&&x%14<=4&&y%14>=2&&y%14<=4)):r()<.5;cells+=`<i class="${k?'k':''}"></i>`}return cells}
async function showVerifiedTicket(event) {
  sheet(`<h3 id="shT">${esc(event.title)}</h3><p role="status">Preparing your ticket…</p><button class="btn ghost" id="later">Back</button>`);
  $('#later').onclick = drawEvSheet;
  const panel = $('#sheetBody').firstElementChild;
  try {
    const { data } = await CAP.fn('issueEventTicket')({ eventId: event.id });
    if (EVS.open !== event || !panel.isConnected) return;
    if (data.checkedIn) {
      sheet(`<h3 id="shT">${esc(event.title)}</h3><p>Checked in. ${fmt(data.points)} points recorded.</p><button class="btn" id="later">Done</button>`);
      $('#later').onclick = closeSheet;
      return;
    }
    sheet(`<h3 id="shT">Door ticket</h3><p>Show this ticket to event staff. It expires in 10 minutes or when check-in closes.</p>
      <div id="verifiedTicketQR" style="text-align:center"></div>
      <p style="overflow-wrap:anywhere;text-align:center"><strong>${esc(data.ticket)}</strong></p>
      <button class="btn ghost" id="later">Back</button>`);
    $('#later').onclick = drawEvSheet;
    const target = $('#verifiedTicketQR');
    if (!window.qrcode) await loadScript('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js');
    const qr = window.qrcode(0, 'M');
    qr.addData(data.ticket);
    qr.make();
    target.innerHTML = qr.createImgTag(5, 16, 'Door ticket QR code');
  } catch (error) {
    if (EVS.open !== event || !panel.isConnected) return;
    sheet(`<h3 id="shT">Ticket unavailable</h3><p>${esc(error.message)}</p><button class="btn ghost" id="later">Back</button>`);
    $('#later').onclick = drawEvSheet;
  }
}

function openStaffTickets() {
  if (!CAP.fn) { toast('Connect to Firebase to verify tickets.'); return; }
  sheet(`<h3 id="shT">Verify an event ticket</h3>
    <label for="staffTicketCode">Ticket code</label>
    <input id="staffTicketCode" autocomplete="off" autocapitalize="none" placeholder="CCE1:…" style="width:100%;margin:8px 0">
    <button class="btn" id="staffVerify">Check in attendee</button>
    <button class="btn ghost" id="staffScan" style="margin-top:8px">Scan QR from photo</button>
    <p id="staffTicketStatus" role="status"></p>`);
  const input = $('#staffTicketCode');
  const status = $('#staffTicketStatus');
  const verify = $('#staffVerify');
  const scan = $('#staffScan');
  verify.onclick = async () => {
    verify.disabled = true;
    status.textContent = 'Checking ticket…';
    try {
      const { data } = await CAP.fn('redeemEventTicket')({ ticket: input.value.trim() });
      status.textContent = data.alreadyCheckedIn ? 'This attendee is already checked in.' :
        `Checked in. ${data.points} points awarded.`;
    } catch (error) {
      status.textContent = error.message;
    } finally {
      verify.disabled = false;
    }
  };
  scan.onclick = async () => {
    const photo = await pickFile('image/*', 'environment');
    if (!photo) return;
    try {
      if (!window.jsQR) await loadScript('https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js');
      const url = URL.createObjectURL(await shrink(photo, 1200));
      try {
        const image = await loadImg(url);
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0);
        const bitmap = context.getImageData(0, 0, canvas.width, canvas.height);
        const result = window.jsQR(bitmap.data, bitmap.width, bitmap.height);
        if (!result?.data.startsWith('CCE1:')) throw new Error('No event ticket QR found. Enter the printed code.');
        input.value = result.data;
        status.textContent = 'Ticket read. Confirm the check-in.';
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      status.textContent = error.message || 'Could not scan this photo. Enter the printed code.';
    }
  };
}

function doorTicket(e){
 if(CAP.fn) return showVerifiedTicket(e);
 const seed=[...(e.id+(CAP.me||'me'))].reduce((a,c)=>a*31+c.charCodeAt(0)>>>0,7),code='EV-'+(seed%1679616).toString(36).toUpperCase().padStart(4,'0');
 sheet(`<span class="tag purple">Door ticket</span><h3 id="shT">${esc(e.title)}</h3><p style="margin:0;color:var(--mute)">Show this at the door. Staff scan it to check you in. Works once, tonight only.</p><div class="qr" aria-label="Your door ticket QR code">${qrCells(seed)}</div><div style="text-align:center;font:700 22px var(--f);letter-spacing:.04em;margin-bottom:14px">${code}</div><button class="btn" id="evScan">Door staff scanned it (demo)</button><button class="btn ghost" id="later" style="margin-top:10px">Back</button>`);
 $('#later').onclick=drawEvSheet;
 $('#evScan').onclick=async()=>{if((S.doorIn||[]).includes(e.id))return;S.doorIn=[...(S.doorIn||[]),e.id];S.pts+=e.pts;save();hud();renderPages();
  if(CAP.db&&CAP.me){try{await CAP.db.doc('rsvps/'+did(e.id+'__'+CAP.me)).set({eid:e.id,uid:CAP.me,in:!!S.liveVis,hidden:!S.rsvpVis,ts:Date.now()})}catch(err){}}
  toast('Checked in. +'+e.pts+' pts');drawEvSheet();renderEvents()}}
async function calendar(e){
 const f=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d+/,'');
 const txt=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Coca-Cola Experiences BU111//EN','BEGIN:VEVENT','UID:'+e.id+'-'+Math.floor(e.start/1e5)+'@cce-bu111','DTSTAMP:'+f(Date.now()),'DTSTART:'+f(e.start),'DTEND:'+f(e.start+e.dur),'SUMMARY:'+e.title,'LOCATION:'+e.where.replace(/([,;])/g,'\\$1'),'DESCRIPTION:Coca-Cola Experiences event. Check in at the door for +'+e.pts+' pts.','BEGIN:VALARM','TRIGGER:-PT2H','ACTION:DISPLAY','DESCRIPTION:'+e.title+' starts in 2 hours','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
 const blob=new Blob([txt],{type:'text/calendar'});
 if(CAP.dl){try{await CAP.dl.save({filename:e.id+'.ics',data:blob});toast('Calendar file saved. Open it to add the event');return}catch(err){}}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=e.id+'.ics';document.body.appendChild(a);a.click();a.remove();toast('Calendar file downloaded')}
// live attendance layer, drawn by the map under the pins
function drawLive(t){
 for(const e of EVENTS){if(!isLive(e))continue;const p=pinOf(e);if(!p)continue;const[sx,sy]=w2s(p.x,p.y);if(sx<-120||sx>VW+120||sy<-120||sy>VH+120)continue;
  const n=hereOf(e);
  if(S.heat){const R=(40+Math.min(80,n*1.6))*Z,g=cx.createRadialGradient(sx,sy,0,sx,sy,R);g.addColorStop(0,'rgba(228,0,43,.45)');g.addColorStop(.6,'rgba(242,162,12,.25)');g.addColorStop(1,'rgba(242,162,12,0)');cx.fillStyle=g;cx.beginPath();cx.arc(sx,sy,R,0,7);cx.fill()}
  for(let k=0;k<2;k++){const ph=((t*.6+k*.5)%1);cx.strokeStyle=`rgba(10,102,209,${.5*(1-ph)})`;cx.lineWidth=2.5;cx.beginPath();cx.arc(sx,sy,16+ph*46,0,7);cx.stroke()}
  const txt=`Live: ${n} here`;cx.font='700 12px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';const w=cx.measureText(txt).width+22,y=sy-70;
  cx.fillStyle='#0A66D1';cx.beginPath();cx.roundRect(sx-w/2,y-11,w,22,11);cx.fill();
  cx.fillStyle='#fff';cx.beginPath();cx.arc(sx-w/2+11,y,3.5,0,7);cx.fill();
  cx.textAlign='center';cx.fillText(txt,sx+5,y+4)}}


// ---------- Firebase backend ----------
async function firebaseConfig() {
  if (window.FIREBASE_CONFIG) return window.FIREBASE_CONFIG;
  if (!/\.(web\.app|firebaseapp\.com)$/.test(location.hostname)) return null;
  try {
    const response = await fetch('/__/firebase/init.json', { signal: AbortSignal.timeout(4000) });
    if (!response.ok) return null;
    const config = await response.json();
    return config.apiKey && config.projectId && config.appId ? config : null;
  } catch (error) {
    console.warn('Could not load the Firebase Hosting configuration', error);
    return null;
  }
}
// Server calls go to the Vercel API (/api/<name>). Same shape as Firebase callables: resolves {data},
// rejects with an Error whose code is 'functions/<code>'. Native and local builds set window.CCE_API_BASE.
function apiBase(){
 const base=window.CCE_API_BASE||'';
 if(!base||/\.vercel\.app$/.test(location.hostname)||location.origin===base)return '';
 return base.replace(/\/$/,'');
}
function apiCall(name,token){
 return async data=>{
  const headers={'Content-Type':'application/json'},bearer=await token();
  if(bearer)headers.Authorization='Bearer '+bearer;
  let response;
  try{response=await fetch(apiBase()+'/api/'+encodeURIComponent(name),{method:'POST',headers,body:JSON.stringify({data:data??null}),signal:AbortSignal.timeout(70_000)})}
  catch(error){const e=new Error(error?.name==='TimeoutError'?'The check took too long. Try again.':'Couldn’t reach the server. Check your connection.');e.code=error?.name==='TimeoutError'?'functions/deadline-exceeded':'functions/unavailable';throw e}
  let body=null;try{body=await response.json()}catch(error){}
  if(!response.ok||body?.error){const e=new Error(body?.error?.message||'Something went wrong. Try again.');e.code='functions/'+(body?.error?.code||'internal');throw e}
  return {data:body.result};
 };
}
function loadFirebaseScript(src){return new Promise((ok,no)=>{const t=document.createElement('script');t.src=src;t.onload=ok;t.onerror=()=>no(new Error('Couldn’t load '+src));document.head.appendChild(t)})}
async function firebaseCaps(config){
 const B='https://cdn.jsdelivr.net/npm/firebase@10.14.1/';
 try{
  for(const f of ['firebase-app-compat.js','firebase-auth-compat.js','firebase-firestore-compat.js','firebase-storage-compat.js'])await loadFirebaseScript(B+f);
  const app=firebase.initializeApp(config),auth=firebase.auth(),fs=firebase.firestore();
  await new Promise(r=>{const off=auth.onAuthStateChanged(()=>{off();r()})});
  // Profiles are written by the API (saveProfile); the app only reads them.
  const saveProfile=()=>null;
  const user={provider:'firebase',signOut:()=>auth.signOut(),
   // No sign-up: every device gets a silent guest account so it can go straight to the main menu.
   guest:async()=>{try{await auth.signInAnonymously()}catch(e){console.warn('Guest sign-in failed',e)}},
   emailAccount:async(email,password,register)=>{
    if(!register){await auth.signInWithEmailAndPassword(email,password);return}
    // A guest who adds an email keeps the same account, so their points and house stay with them.
    if(auth.currentUser?.isAnonymous){await auth.currentUser.linkWithCredential(firebase.auth.EmailAuthProvider.credential(email,password));return}
    const result=await auth.createUserWithEmailAndPassword(email,password);
   },
   refreshEmail:async()=>{
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    return auth.currentUser.emailVerified;
   },
   verified:()=>!!auth.currentUser,
   id:async()=>auth.currentUser&&auth.currentUser.uid,
   isAnon:()=>!!(auth.currentUser&&auth.currentUser.isAnonymous),
   profiles:async ids=>{const out={};await Promise.all(ids.map(async i=>{try{const d=await fs.doc('profiles/'+i).get();if(d.exists)out[i]={name:d.data().firstName||d.data().name||''}}catch(e){}}));return out},
   canEdit:async()=>{try{return (await auth.currentUser.getIdTokenResult()).claims.staff===true}catch(e){return false}},
   signIn:async()=>{const p=new firebase.auth.GoogleAuthProvider(),cur=auth.currentUser;let r;
    try{r=cur&&cur.isAnonymous?await cur.linkWithPopup(p):await auth.signInWithPopup(p)}
    catch(e){if(e.code==='auth/credential-already-in-use'&&e.credential)r=await auth.signInWithCredential(e.credential);else throw e}
    await saveProfile(r.user);return r.user}};
  const assets=config.storageBucket?{upload:async blob=>{const ref=firebase.storage().ref('posts/'+auth.currentUser.uid+'/'+Date.now()+'.jpg');await ref.put(blob,{contentType:blob.type||'image/jpeg'});return{id:await ref.getDownloadURL()}}}:null;
  CAP.backend='firebase';CAP.fn=name=>apiCall(name,()=>auth.currentUser?auth.currentUser.getIdToken():null);
  return [fs,user,assets]}
 catch(e){console.error(e);return [null,null,null]}}
const imgSrc=v=>!v?'':/^https:\/\/firebasestorage\.googleapis\.com\//.test(v)?v:/^seed\/[a-z0-9_-]+\.jpg$/.test(v)?v:/^[A-Za-z0-9_-]+$/.test(v)?'/_blob/'+v:'';
// server-side fraud signals on Firebase (other people's checks stay private); direct queries on claude.ai
async function fraudSignals(lot,dev){
 if(CAP.fn){try{return (await CAP.fn('fraudSignals')({lot:lot||null,device:dev})).data}catch(e){return null}}
 if(!CAP.db)return null;
 try{const o={lotClaims:0,lotMine:false,devAccounts:1,mine24:0};
  if(lot){const s=await CAP.db.collection('checks').where('lot','==',lot).limit(60).get();const u=new Set(s.docs.map(d=>d.data().uid));o.lotClaims=u.size;o.lotMine=u.has(CAP.me)}
  const s2=await CAP.db.collection('checks').where('device','==',dev).limit(60).get();o.devAccounts=new Set(s2.docs.map(d=>d.data().uid).concat([CAP.me])).size;
  const s3=await CAP.db.collection('checks').where('uid','==',CAP.me||'-').orderBy('ts','desc').limit(10).get();o.mine24=s3.docs.filter(d=>Date.now()-(+d.data().ts)<864e5).length;return o}
 catch(e){return null}}

const WATERLOO_SPOTS = [
  ['Waterloo Park', 'Picnics, the first snowfall, skating at Silver Lake', 43.4657, -80.5287],
  ['Uptown Waterloo Public Square', 'Festivals, outdoor movies and the winter rink', 43.4651, -80.5226],
  ['University of Waterloo', 'Campus Firsts with your house', 43.4723, -80.5449],
  ['Wilfrid Laurier University', 'Campus Firsts with your house', 43.4738, -80.5275],
  ['Columbia Lake', 'Trails and the first fall colours', 43.4743, -80.5567],
  ['Conestoga Mall', 'First Boxing Day sale', 43.4975, -80.5281],
  ["St. Jacobs Farmers' Market", 'First maple syrup and apple fritters', 43.5098, -80.5543],
  ['Kitchener Market', 'Saturday market breakfast', 43.4475, -80.4879],
];
async function startStreetMap() {
  const host = $('#realMap'), status = host.querySelector('.map-status');
  try {
    if (!window.L) await loadScript('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js');
    const map = L.map(host, { zoomControl: false, scrollWheelZoom: false }).setView([43.4643, -80.5204], 13);
    CAP.map = map;
    const layer = L.tileLayer(window.CCE_MAP_TILES || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: window.CCE_MAP_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    });
    let loaded = false;
    layer.once('tileload', () => { loaded = true; status.remove(); });
    layer.on('tileerror', () => { if (!loaded) status.textContent = 'Map tiles unavailable. Check your connection.'; });
    layer.addTo(map);
    // Places in Waterloo Region where Firsts happen.
    for (const [name, what, lat, lng] of WATERLOO_SPOTS)
      L.circleMarker([lat, lng], { radius: 7, color: '#fff', weight: 2, fillColor: '#E30613', fillOpacity: 1 })
        .bindPopup(`<b>${esc(name)}</b><br>${esc(what)}`).addTo(map);
    // Live location: once allowed, the dot follows you (watchPosition) with an accuracy ring.
    let marker, ring, watch = null, first = true;
    $('#meBtn').onclick = () => {
      if (!navigator.geolocation) { toast('Location is unavailable.'); return; }
      if (watch !== null) { map.setView(marker.getLatLng(), 16); return; }
      first = true;
      watch = navigator.geolocation.watchPosition(({ coords }) => {
        const position = [coords.latitude, coords.longitude];
        if (marker) { marker.setLatLng(position); ring.setLatLng(position).setRadius(coords.accuracy); }
        else {
          ring = L.circle(position, { radius: coords.accuracy, color: '#1C1617', weight: 1, opacity: .3, fillOpacity: .08 }).addTo(map);
          marker = L.circleMarker(position, { radius: 8, color: '#fff', weight: 3, fillColor: '#1C1617', fillOpacity: 1 }).addTo(map);
        }
        if (first) { map.setView(position, 16); first = false; }
      }, () => { toast('Allow location to see yourself on the map.'); if (watch !== null) navigator.geolocation.clearWatch(watch); watch = null; },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 });
    };
  } catch (error) {
    status.textContent = 'Street map temporarily unavailable.';
    console.warn(error);
  }
}

// Wakes the verification backend early (it sleeps when idle), so models are loaded by the time a photo or video is sent.
let wokeAt=0;
function wakeVerify(){const api=window.CCE_VERIFY_API||window.CCE_FALLBACK_API;if(!api||Date.now()-wokeAt<120000)return;wokeAt=Date.now();fetch(String(api).replace(/\/$/,'')+'/healthz',{mode:'cors',cache:'no-store'}).catch(()=>{})}
// ---------- boot ----------
(async()=>{
 wakeVerify();
 if(new URLSearchParams(location.search).get('demo')==='house'){startHouseDemo();return}
 setAccountGate(true);
 const config = await firebaseConfig().catch(() => null);
 if (!config) { showAccountGate('Firebase is unavailable. Check your connection and try again.'); return; }
 const [db,user,assets]=await firebaseCaps(config);
 Object.assign(CAP,{db,user,assets});
 if (!user) { showAccountGate('Could not connect to sign-in. Check your connection and try again.'); return; }
 CAP.me=await user.id();
 if (!CAP.me) { await user.guest(); CAP.me=await user.id(); }

 setAccountGate(false);
 FX.stagger([$('header.home'),$('.tools'),$('#homeOpening'),$('#weekCard'),$('nav')],{y:18,gap:.06,delay:.1});
 hud();syncHeat();renderPages();renderEvents();
 if(location.hash==='#invite')toast('You were invited! Finish Week 1 and you both get +50');
 const invite=location.hash.match(/house=([A-Za-z0-9]{6})/);
 if(invite){pendingCode=invite[1].toUpperCase();FEED.mode='house';tab('feed');toast('Join the house with code '+pendingCode)}
 $('#evBtn').onclick=()=>tab('events');
 $('#weekCard').onclick=openWeeklySubmission;
 $('#homeOpening').onclick=()=>openOpeningCheck(false);
 if (drinkNNDemo) openDrinkNNDemo();
 else startStreetMap();
 names([CAP.me]);
 await Promise.all([loadCampaign(),loadCloudAccount()]);
 loadMemories();loadRedemptions();loadProfile();
 subscribeFeed();subscribeSocial();syncPlayer();renderPages();renderEvents();cnnRestore().then(()=>renderPages());
})();
}
