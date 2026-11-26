{
const $=s=>document.querySelector(s), scr=$('#scr');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ICON={check:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#fff" stroke-width="3"><path d="M5 12l5 5 9-10"/></svg>',
 warn:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#fff" stroke-width="3"><path d="M12 7v6M12 17v.5"/></svg>',
 cheers:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 3h5l-1 9H8zM13 5h5l-1 9h-3"/><path d="M9.5 12v6M15.5 14v5M7 21h5M13 21h5"/></svg>',
 cheersOn:'<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M7 3h5l-1 9H8zM13 5h5l-1 9h-3"/><path d="M9.5 12v6M15.5 14v5M7 21h5M13 21h5" fill="none"/></svg>',
 cmt:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h16v11H9l-5 4z"/></svg>'};
// ---------- state ----------
const DEF={pts:1240,done:11,week:12,streak:4,weekDone:false,spots:[],heat:false,onb:true,share:true,entries:0,receipts:[],myPosts:[],invites:0,aiOk:true,board:true,coarse:true,family:false,squad:'',friends:[],rsvp:[],doorIn:[],togetherWk:0,squadOnly:false,sqPts:true,nudgeOk:true,rsvpVis:true,liveVis:true};
let S;try{S=Object.assign({},DEF,JSON.parse(localStorage.getItem('cce2')||'{}'))}catch(e){S={...DEF}}
const save=()=>{try{localStorage.setItem('cce2',JSON.stringify(S))}catch(e){}syncPlayer()};
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),2400)};
const fmt=n=>Number(n).toLocaleString('en-CA');
function hud(){$('#pts').textContent=fmt(S.pts);$('#streak').textContent=S.streak}
const abs=p=>new URL(p,location.href).href;
const ago=ts=>{const m=Math.round((Date.now()-ts)/60000);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' d ago'};

// ---------- platform capabilities (each may be null) ----------
const CAP={db:null,user:null,sample:null,assets:null,dl:null,me:null,imgs:false};
const use=n=>(window.claude&&claude.use)?claude.use(n).catch(()=>null):Promise.resolve(null);

const FIRSTS=[['Fall',['Desi grocery run','Butter chicken poutine','Gerrard India Bazaar','Fall colours hike','Apple picking','Garba night','Dussehra mela','Halloween','Diwali in Canada','Desi hockey night','Desi street-food crawl','First snowfall walk','Langar at a gurdwara']],
['Winter',['Skate to Bollywood','Bollywood movie night','Christmas, desi style','New Year’s countdown','Tobogganing','Lohri and Sankranti','Indoor cricket','Republic Day brunch','Live hockey game','Chaat and the big game','Family Day call home','Bhangra class','Sangeet night']],
['Spring',['Eid night market','Dosa brunch','Holi colours','IPL opening night','Ugadi and Gudi Padwa','Vaisakhi parade','Sugar shack','Cricket in the park','Cook Maa’s recipe','Bike share ride','Grow a desi garden','Victoria Day fireworks','IPL final party']],
['Summer',['Mango season','Patio chai night','Beach day','Canada Day in a kurta','Campfire chai','Niagara Falls','Chai and pakora picnic','Desi summer mela','Carnival','India Day parade','Rakhi with new family','Janmashtami','One Year Canadian']]];

