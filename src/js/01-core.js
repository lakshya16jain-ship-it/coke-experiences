{
const $=s=>document.querySelector(s), scr=$('#scr');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ICON={check:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#fff" stroke-width="3"><path d="M5 12l5 5 9-10"/></svg>',
 warn:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#fff" stroke-width="3"><path d="M12 7v6M12 17v.5"/></svg>',
 cheers:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 3h5l-1 9H8zM13 5h5l-1 9h-3"/><path d="M9.5 12v6M15.5 14v5M7 21h5M13 21h5"/></svg>',
 cheersOn:'<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M7 3h5l-1 9H8zM13 5h5l-1 9h-3"/><path d="M9.5 12v6M15.5 14v5M7 21h5M13 21h5" fill="none"/></svg>',
 cmt:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h16v11H9l-5 4z"/></svg>'};
// ---------- state ----------
const DEF={pts:1240,done:11,week:12,streak:4,weekDone:false,spots:[],heat:false,onb:true,share:true,entries:0,receipts:[],myPosts:[],invites:0,aiOk:true,board:true,coarse:true,family:false,house:'',friends:[],rsvp:[],doorIn:[],togetherWk:0,houseOnly:false,sqPts:true,nudgeOk:true,rsvpVis:true,liveVis:true,keepMem:true};
let S;try{S=Object.assign({},DEF,JSON.parse(localStorage.getItem('cce2')||'{}'))}catch(e){S={...DEF}}
function demoCampaignWeek(now = new Date()) {
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(now);
  const get = name => Number(date.find(part => part.type === name).value);
  const days = (Date.UTC(get('year'), get('month') - 1, get('day')) - Date.UTC(2026, 8, 7)) / 86_400_000;
  return Math.min(52, Math.max(1, 1 + Math.floor(days / 7)));
}
if (S.week !== demoCampaignWeek()) {
  S.week = demoCampaignWeek();
  S.weekDone = false;
}
const save=()=>{try{localStorage.setItem('cce2',JSON.stringify(S))}catch(e){}saveCloudPreferences();syncPlayer()};
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),2400)};
const fmt=n=>Number(n).toLocaleString('en-CA');
function hud(){
  // The pot lives in the house card; count it up there so the number and the fizz land together.
  const ptsEl=$('#hcPot'),nextPts=CAP.fn?(CAP.verifiedBalance??0):S.pts;
  if(ptsEl){if(hud.shown===undefined||hud.shown===nextPts)ptsEl.textContent=fmt(nextPts);else FX.count(ptsEl,hud.shown,nextPts,fmt)}
  hud.shown=nextPts;
  $('#streak').textContent=CAP.fn?(CAP.streak??0):S.streak;
  const card=$('#weekCard');
  const week=CAP.fn?CAP.activeWeek:S.week;
  const first=firstForWeek(week);
  let house='';try{house=S.house&&houseOf(S.house)?.name||''}catch(e){}
  $('#homeWhere').textContent=week?(house?'Week '+week+' of 52':'Brampton · Week '+week):'Brampton';
  if(first){
    card.querySelector('.t').textContent=first;
    card.querySelector('[data-week-description]').textContent='Week '+week+' · 2× points this week · ends Sunday';
    card.setAttribute('aria-label','Week '+week+': '+first+', take a selfie for '+pointsForWeek(week)*2+' points');
    const pts=card.querySelector('.pts');if(pts)pts.textContent='+'+pointsForWeek(week)*2;
  }
}
const abs=p=>new URL(p,location.href).href;
const ago=ts=>{const m=Math.round((Date.now()-ts)/60000);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' d ago'};

// ---------- platform capabilities (each may be null) ----------
const CAP={db:null,user:null,sample:null,assets:null,dl:null,me:null,imgs:false};
const use=n=>(window.claude&&claude.use)?claude.use(n).catch(()=>null):Promise.resolve(null);

const FIRSTS=[
  ["Fall",["Visit an Indian Store","Visit Tim Hortons","First poutine","Watch an IPL match","First Thanksgiving","First fall colours","First Diwali in Canada","First Halloween","Buy Maple Syrup","Visit Costco","Visit Canadian Tire","First hockey on TV","Visit a Biryani Restaurant"]],
  ["Winter",["First snowfall","First snowman","Go Ice Skating","First hockey game","Watch a Bollywood Movie","First New Year’s countdown","First Lohri bonfire","First BeaverTail","First snow day","First winter boots","First tobogganing","Visit a North Indian Restaurant","First Family Day"]],
  ["Spring",["First maple taffy","First Holi in Canada","First reading-week trip","First cherry blossoms","Visit a South Indian Restaurant","First playoff watch party","First Vaisakhi parade","First exam study group","First island ferry","First farmers’ market","First Victoria Day fireworks","Buy Magic Masala Lays","First convocation"]],
  ["Summer",["First Canada Day","First beach day","First Niagara trip","First camping night","Eat a Mango","First summer fair","First Caribbean Carnival","First games night","Drink Chai","First Blue Jays game","First outdoor movie","First road trip","One Year Canadian party"]]
];
const firstForWeek=week=>FIRSTS.flatMap(([,firsts])=>firsts)[week-1];
const FIRST_EVIDENCE = [
  "Indian grocery storefront or the groceries bought during the visit",
  "Tim Hortons storefront, counter, or branded order",
  "Poutine with fries, cheese curds, and gravy",
  "IPL watch-party setting with cricket match context",
  "Thanksgiving meal or gathering",
  "Fall foliage at an outing",
  "Diyas, rangoli, or a Diwali gathering",
  "Costume, pumpkins, or Halloween decorations",
  "Maple syrup packaging and shopping context",
  "Costco storefront, cart, or membership-store setting",
  "Canadian Tire storefront or in-store context",
  "Hockey game visible in a genuine watch-party setting",
  "Biryani meal or the restaurant storefront",
  "New snow at the place of the outing",
  "A newly built snowman outdoors",
  "Ice skates at an active skating rink",
  "A live hockey rink or spectator area",
  "Bollywood cinema ticket or visit context",
  "Time and gathering context for a New Year’s countdown",
  "A supervised bonfire at a Lohri gathering",
  "A BeaverTail pastry or branded venue",
  "Distinct snow-day activity or weather context",
  "Winter boots and their shopping or use context",
  "Toboggan and snowy hill",
  "North Indian restaurant storefront or meal",
  "A Family Day activity or gathering",
  "Maple taffy on snow, stick, or sugar-shack setting",
  "Holi event setting or coloured powder celebration",
  "A travel setting from the reading-week outing",
  "Flowering cherry trees at the outing",
  "South Indian restaurant storefront or meal",
  "Playoff viewing setting with game context",
  "Vaisakhi parade setting, floats, or event signage",
  "An in-person or online study session with coursework context",
  "Ferry boarding, deck, or terminal",
  "Farmers’ market stalls or market signage",
  "Victoria Day fireworks or named event venue",
  "Magic Masala Lay’s packaging with shopping context",
  "Convocation setting, gown, or venue",
  "Canada Day gathering, fireworks, or event signage",
  "Beach outing with shoreline context",
  "Niagara Falls, Niagara-area attraction, or trip context",
  "Campsite, tent, or overnight camping setting",
  "A mango cut, served, or ready to eat",
  "Summer fair rides, stalls, or event signage",
  "Caribbean Carnival route, performers, or event signage",
  "Board games or a group gaming setting",
  "Chai in a cup or the preparation scene",
  "Blue Jays venue, ticket, or live game setting",
  "Outdoor movie screen with viewing area context",
  "A road-trip stop, destination, or travel context",
  "The one-year celebration gathering or venue"
];
const evidenceForWeek=week=>FIRST_EVIDENCE[week-1];
// Base points by time and money committed: 50 quick or free, 100 an outing, 200 a ticketed event or trip.
// Doubled when done in its own week. scripts/schedule.mjs publishes these to the server.
const FIRST_POINTS = [
  50,50,50,100,100,100,100,100,50,50,50,50,100,
  50,50,100,200,100,100,100,50,50,100,100,100,100,
  100,100,200,100,100,100,100,50,100,50,100,50,200,
  100,100,200,200,50,100,100,50,50,200,100,200,200
];
const pointsForWeek=week=>FIRST_POINTS[week-1]??100;

