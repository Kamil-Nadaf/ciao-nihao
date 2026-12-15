(function(){
'use strict';
/* Language Practice Sheet. One engine for every language; all language data lives in packs (see src/packs/). */

/* ---------- helpers ---------- */
const FRAMED=(()=>{try{return window.top!==window}catch(e){return true}})();   /* inside another page, downloads are blocked */
const $=(s,r)=>(r||document).querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const rnd=n=>Math.floor(Math.random()*n);
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const pick=a=>a[rnd(a.length)];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const pad=n=>String(n).padStart(2,'0');
const dstr=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const todayStr=()=>dstr(new Date());
const dayDiff=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const addDays=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return dstr(d)};
const fmtMin=m=>m<1?'under a minute':Math.round(m)+' min';
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
const cap=x=>x.charAt(0).toUpperCase()+x.slice(1);
/* text matching: case, curly apostrophes, punctuation and extra spaces never matter */
const norm=s=>String(s||'').normalize('NFC').toLowerCase().replace(/[’‘`´]/g,"'").replace(/[.,;:!?¿¡"()]/g,' ').replace(/'\s+/g,"'").replace(/\s+/g,' ').trim();
const flat=s=>norm(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').normalize('NFC');

/* ---------- saved state ---------- */
const KEY='language-practice.v1';
const newLang=()=>({start:todayStr(),cards:{},log:{},custom:[],read:{},scope:[],list:'',goal:{label:'',date:'',per:10}});
const defaults=()=>({v:1,cur:window.PACKLIST[0].code,profile:{name:''},langs:[],L:{},
  set:{theme:'auto',accent:'amber',dir:'auto',rate:1,autoSpeak:true,accents:false,article:false,len:20,weak:false,learned:true}});
let S=null,storeOK=true;
try{S=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){S=null}
if(!S||!S.set||!S.L)S=defaults();
S.set=Object.assign(defaults().set,S.set);
let saveTimer=null;
function saveNow(){clearTimeout(saveTimer);saveTimer=null;try{localStorage.setItem(KEY,JSON.stringify(S));storeOK=true}catch(e){storeOK=false}}
function save(){clearTimeout(saveTimer);saveTimer=setTimeout(saveNow,150)}
/* two open tabs: take over what the other tab saved instead of overwriting it later */
window.addEventListener('storage',e=>{if(e.key===KEY&&e.newValue&&!saveTimer){try{const o=JSON.parse(e.newValue);if(o&&o.set&&o.L){const same=o.cur===S.cur;S=o;if(same){buildWords();if(['home','cards','topics','topic','add','dict','quiz'].includes(view)&&!$('#layer').innerHTML&&!document.activeElement.matches('input,textarea,select'))render()}else boot()}}catch(x){}}});
window.addEventListener('pagehide',()=>{if(saveTimer)saveNow()});

/* ---------- theme ---------- */
const mq=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):null;
function applyTheme(){const t=S.set.theme,r=document.documentElement,dark=t==='dark'||t==='glass'||(t==='auto'&&mq&&mq.matches);
  r.dataset.look=t==='paper'?'paper':t==='glass'?'glass':'book';r.dataset.mode=t==='paper'?'light':dark?'dark':'light';r.dataset.accent=S.set.accent;
  const m=$('meta[name=theme-color]');if(m)m.content=getComputedStyle(r).getPropertyValue('--bg').trim()||'#F4EEE2'}
applyTheme();if(mq&&mq.addEventListener)mq.addEventListener('change',applyTheme);

/* ---------- current language ---------- */
let PK=null,P=null;            /* PK = language pack, P = your data for that language */
let V=[],BYID={},BYKEY={},LISTS=[],EX={},AU=new Set();
function splitArt(h){const s=h.trim();for(const a of (PK.articles||[]).slice().sort((x,y)=>y.length-x.length)){
    const p=a.endsWith("'")?a:a+' ';if(s.toLowerCase().replace(/’/g,"'").startsWith(p)&&s.length>p.length)return{a,b:s.slice(p.length).trim()}}
  return{a:'',b:s}}
const idOf=h=>norm(h);
const genderOf=c=>{const m=/ \((m|f)\)$/.exec(c.h||'');return m?m[1]:''};
const clean=h=>String(h||'').replace(/ \((m|f)\)$/,'').trim();
function buildWords(){
  P=S.L[S.cur]||(S.L[S.cur]=newLang());
  V=[];BYID={};BYKEY={};LISTS=PK.topics.map(t=>({k:t.k,t:t.t}));
  const add=v=>{if(BYID[v.id])return;V.push(v);BYID[v.id]=v;[v.h,v.b].forEach(x=>{const k=flat(x);if(!BYKEY[k])BYKEY[k]=v})};
  PK.vocab.forEach(w=>add({id:idOf(w.h),h:w.h,...splitArt(w.h),g:w.g||'',pl:w.pl||'',e:w.e,em:w.em||'',l:w.l}));
  P.custom.forEach(c=>{add({id:idOf(c.h),h:c.h,...splitArt(c.h),g:c.g==='m'||c.g==='f'?c.g:'',pl:c.pl||'',e:c.e,em:'',l:c.l||'My words',x:c.x||'',own:1});
    const k=c.l||'My words';if(!LISTS.some(l=>l.k===k))LISTS.push({k,t:k,own:1})});
  P.scope=P.scope.filter(k=>LISTS.some(l=>l.k===k));
  EX={};PK.sentences.forEach(s=>s.m.forEach(m=>{const id=m[2];if(!EX[id])EX[id]=s}));
  AU=new Set(PK.audio||[])}
const lname=k=>(LISTS.find(l=>l.k===k)||{t:k}).t;
const inList=k=>V.filter(v=>v.l===k);

function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error(src));document.head.appendChild(s)})}
window.PACKS=window.PACKS||{};window.LDICT=window.LDICT||{};
async function boot(){
  stopAudio();ST=QZ=TY=SB=null;DIC=null;DICP=null;closeSheet();
  const info=window.PACKLIST.find(p=>p.code===S.cur);
  if(info){if(!window.PACKS[S.cur]){try{await loadScript('packs/'+S.cur+'.js')}catch(e){$('#view').innerHTML='<section class="card"><b>The word list did not load.</b><p class="small muted">Check the connection, then reload the page.</p></section>';return}}PK=window.PACKS[S.cur]}
  else{const c=S.langs.find(l=>l.code===S.cur);if(!c){S.cur=window.PACKLIST[0].code;return boot()}
    PK={code:c.code,name:c.name,native:c.name,flag:'',hello:'',tts:c.tts,accents:'',articles:[],articleQuiz:[],topics:[],vocab:[],sentences:[],grammar:[],audio:[],own:1}}
  buildWords();findVoice();view='home';vp={};render();window.scrollTo(0,0)}

/* ---------- speech: recorded clip, then the device's voice, then an online voice ---------- */
let voice=null;
function findVoice(){voice=null;if(!('speechSynthesis' in window)||!PK||!PK.tts)return;const want=PK.tts.toLowerCase(),base=want.split('-')[0];
  const vs=speechSynthesis.getVoices().filter(v=>v.lang.toLowerCase().replace('_','-').split('-')[0]===base);
  voice=vs.find(v=>v.lang.toLowerCase().replace('_','-')===want&&v.localService)||vs.find(v=>v.lang.toLowerCase().replace('_','-')===want)||vs[0]||null}
if('speechSynthesis' in window)speechSynthesis.onvoiceschanged=findVoice;
function fnv(t){const b=new TextEncoder().encode(t);let h=0x811c9dc5;for(let i=0;i<b.length;i++){h^=b[i];h=Math.imul(h,16777619)>>>0}return h.toString(16).padStart(8,'0')+'-'+b.length.toString(16)}
let curA=null,seq=0;
function stopAudio(){seq++;if(curA){try{curA.pause()}catch(e){}curA=null}if('speechSynthesis' in window)try{speechSynthesis.cancel()}catch(e){}}
function playUrl(u,fail){const id=seq,a=new Audio(u);curA=a;a.playbackRate=S.set.rate;let done=false;
  const f=err=>{if(done||id!==seq)return;done=true;if(err&&err.name==='NotAllowedError')return;if(fail)fail()};
  a.onerror=()=>f();const p=a.play();if(p&&p.catch)p.catch(f)}
function speakDevice(t){if(!voice)return false;try{const u=new SpeechSynthesisUtterance(t);u.lang=voice.lang;u.voice=voice;u.rate=S.set.rate*.95;speechSynthesis.speak(u);return true}catch(e){return false}}
function speak(t){stopAudio();
  const online=()=>{if(!PK.tts)return toast('No voice is set for this language');
    playUrl('https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl='+encodeURIComponent(PK.tts.split('-')[0])+'&q='+encodeURIComponent(t),()=>toast('No '+PK.name+' voice on this device. Add one in its speech settings.'))};
  const rest=()=>{if(!speakDevice(t))online()};
  const k=fnv(t);if(AU.has(k)){const d=window.AUDIODATA&&window.AUDIODATA[k];playUrl(d?'data:audio/mpeg;base64,'+d:'audio/'+PK.code+'/'+k+'.mp3',rest)}else rest()}

/* ---------- spaced repetition (same schedule as the HSK app) ---------- */
const IV=[0,6,24,48,96,168];
const cs=id=>P.cards[id]||(P.cards[id]={b:0,due:0,seen:0,ok:0,bad:0,last:0});
const seen=id=>!!(P.cards[id]&&P.cards[id].seen>0);
function L(){const t=todayStr();return P.log[t]||(P.log[t]={new:0,rev:0,qn:0,qok:0,ty:0,sb:0,target:0,t:0})}
/* cards teach a word; quizzes (quiz=true) only update words you have already met on a card */
function grade(id,ok,cram,quiz){if(!BYID[id]||quiz&&!seen(id))return;const c=cs(id),now=Date.now(),first=c.seen===0,due=c.due<=now;c.seen++;c.last=now;
  if(ok){c.ok++;if(first||due||c.b===0){c.b=Math.min(5,c.b+1);c.due=now+IV[c.b]*36e5}}else{c.bad++;c.b=c.b>=3?1:0;c.due=now}
  const l=L();if(first)l.new++;else if(due&&!cram)l.rev++;save()}
const isWeak=v=>{const c=P.cards[v.id];return !!c&&c.seen>0&&(c.bad>c.ok||c.b<=1&&c.bad>0)};
function pool(scope){const sc=scope||P.scope;return sc.length?V.filter(v=>sc.includes(v.l)):V.slice()}
const dueNow=a=>{const n=Date.now();return a.filter(v=>seen(v.id)&&P.cards[v.id].due<=n).sort((x,y)=>P.cards[x.id].due-P.cards[y.id].due)};
const unseen=a=>{const u=a.filter(v=>!seen(v.id));return u.filter(v=>v.own).concat(u.filter(v=>!v.own))};   /* your own words come first */
const known=a=>a.filter(v=>seen(v.id)&&P.cards[v.id].b>=3).length;
const learning=a=>a.filter(v=>seen(v.id)&&P.cards[v.id].b<3).length;
function target(){const l=L();if(!l.target){const g=P.goal;
    if(g.per>0)l.target=g.per;else{const left=g.date?Math.max(1,dayDiff(todayStr(),g.date)):30;l.target=clamp(Math.ceil((unseen(V).length+l.new)/Math.max(1,left-2)),5,60)}save()}
  return l.target}
function goalTxt(){const g=P.goal;if(!g.date)return plural(target(),'new word')+' a day';const lb=g.label||'goal',n=dayDiff(todayStr(),g.date);
  return n>1?`${n} days to ${lb}`:n===1?`${cap(lb)} tomorrow`:n===0?`${cap(lb)} today`:'Goal date passed'}
function streak(){let n=0,d=todayStr();const act=k=>{const l=P.log[k];return l&&l.new+l.rev+l.qn+l.sb>0};if(!act(d))d=addDays(d,-1);while(act(d)){n++;d=addDays(d,-1)}return n}
function accuracy(){let ok=0,bad=0;Object.values(P.cards).forEach(c=>{ok+=c.ok;bad+=c.bad});return ok+bad?Math.round(100*ok/(ok+bad)):null}

/* ---------- router and shared UI ---------- */
let view='home',vp={},prev=['home',{}],ST=null,QZ=null,TY=null,SB=null;
const I=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const TABS=[['home','Today',I('<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>')],['cards','Cards',I('<rect x="3" y="7" width="13" height="13" rx="2"/><path d="M8 7V5a1 1 0 0 1 1-1h11a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-4"/>')],
  ['topics','Topics',I('<path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4z"/><path d="M20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z"/>')],['quiz','Quiz',I('<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.5-5.5"/>')],
  ['add','My words',I('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>')],['dict','Dictionary',I('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>')]];
const w=(t,c)=>`<span class="word ${c||''}" lang="${esc(PK.tts||'')}" dir="auto">${esc(t)}</span>`;
const gTag=v=>v.g?` <span class="mini">(${v.g==='m'?'masc.':'fem.'})</span>`:'';
function go(v,p){view=v;vp=p||{};clearTimeout(sugT);stopAudio();render();window.scrollTo(0,0)}
function mount(h){$('#view').innerHTML=h}
function render(){
  const cur={topic:'topics',study:'cards',qz:'quiz',qres:'quiz',type:'quiz',build:'quiz',me:''}[view];const c=cur===undefined?view:cur;
  $('#tabs').innerHTML=`<button class="sbrand" data-act="langs" aria-label="Change language"><b>${esc(PK.native)}</b><span>Language Practice</span></button>`+
    TABS.map(t=>`<button class="tab" data-act="tab" data-v="${t[0]}" ${t[0]===c?'aria-current="page"':''}>${t[2]}<span class="n">${t[1]}</span></button>`).join('');
  const me=$('#me'),show=['home','cards','topics','quiz','add','dict'].includes(view);me.hidden=!show;document.body.classList.toggle('hasme',show);
  me.textContent=(S.profile.name||PK.native).trim().charAt(0).toUpperCase()||'A';
  document.body.classList.toggle('w',view==='home');
  ({home:vHome,cards:vCards,topics:vTopics,topic:vTopic,quiz:vQuiz,add:vAdd,dict:vDict,study:vStudy,qz:vQz,qres:vQres,type:vType,build:vBuild,me:vMe})[view]()}
let toastT=null;
function toast(t){document.querySelectorAll('.toast').forEach(x=>x.remove());const d=document.createElement('div');d.className='toast';d.setAttribute('role','status');d.textContent=t;document.body.appendChild(d);clearTimeout(toastT);toastT=setTimeout(()=>d.remove(),2600)}
let lastFocus=null;
function sheet(h){if(!$('#layer').innerHTML)lastFocus=document.activeElement;$('#layer').innerHTML=`<div class="scrim" data-act="closesheet"><div class="sheet" role="dialog" aria-modal="true" tabindex="-1" data-stop="1">${h}</div></div>`;$('.sheet').focus({preventScroll:true})}
function closeSheet(){const l=$('#layer');if(l&&l.innerHTML){l.innerHTML='';if(lastFocus&&lastFocus.isConnected)lastFocus.focus({preventScroll:true})}}
const top_=(t,x)=>`<div class="top"><h1>${t}</h1>${x||''}</div>`;
const bars=a=>{const n=a.length||1;return `<i class="k" style="width:${100*known(a)/n}%"></i><i class="l" style="width:${100*learning(a)/n}%"></i>`};
function scopeChips(){const sc=P.scope;return `<div class="chips" role="group" aria-label="Topics"><button class="chip" aria-pressed="${!sc.length}" data-act="scope" data-k="">All</button>`+
  LISTS.map(l=>`<button class="chip" aria-pressed="${sc.includes(l.k)}" data-act="scope" data-k="${esc(l.k)}">${esc(l.t)}</button>`).join('')+`</div><p class="small muted">${sc.length?'':'All topics, '}${plural(pool().length,'word')} selected.</p>`}
const boxes=id=>{const b=seen(id)?P.cards[id].b:0;return `<div class="boxes" role="img" aria-label="Memory level ${b} of 5">${[1,2,3,4,5].map(i=>`<i class="${i<=b?'on':''}"></i>`).join('')}</div>`};
const size=h=>h.length<=7?'s1':h.length<=12?'s2':h.length<=20?'s3':'s4';
const say=(t,l)=>`<button class="${l?'btn sm':'icon'}" data-act="say" data-t="${esc(t)}" aria-label="Play ${esc(t)}">🔊${l?' '+l:''}</button>`;
const emptyCard=()=>`<section class="card"><b>No ${esc(PK.name)} words yet</b><p class="small muted" style="margin:6px 0 12px">This language starts empty. Add at least four words and the cards and quizzes will work.</p><button class="btn primary block" data-act="tab" data-v="add">Add words</button></section>`;

/* ---------- TODAY ---------- */
function vHome(){
  const brand=`<div class="top"><button class="pill lang" data-act="langs" aria-label="Change language">${PK.flag?PK.flag+' ':''}${esc(PK.name)} ▾</button><div class="sp"></div><button class="pill" data-act="goal" aria-label="Edit goal"><b>${esc(goalTxt())}</b></button></div>`;
  if(!V.length)return mount(brand+emptyCard());
  const l=L(),tg=target(),due=dueNow(V).length,un=unseen(V).length,nNew=Math.min(Math.max(0,tg-l.new),un),mins=Math.min(due,60)*.2+nNew*.5;
  const tasks=[{t:'Learn new words',s:`${Math.min(l.new,tg)} of ${tg}`,d:l.new>=tg||!un},{t:'Review what is due',s:due?`${due} waiting`:'Nothing due now',d:!due&&l.rev+l.new>0},
    {t:'Quiz yourself',s:`${Math.min(l.qn,20)} of 20 questions`,d:l.qn>=20},{t:'Type 5 words from memory',s:`${l.ty} typed`,d:l.ty>=5}];
  if(PK.sentences.length)tasks.push({t:'Build 5 sentences',s:`${l.sb} built`,d:l.sb>=5});
  const weak=V.filter(isWeak).sort((a,b)=>(P.cards[b.id].bad-P.cards[b.id].ok)-(P.cards[a.id].bad-P.cards[a.id].ok)).slice(0,8),acc=accuracy(),k=known(V);
  mount(`${brand}
  ${storeOK?'':'<section class="card small" style="color:var(--bad)">This browser is not letting the app save. Progress will be lost when you close the page.</section>'}
  <div class="hgrid"><div class="hc">
  <section class="card hero"><div><div class="muted small">${S.profile.name?esc(S.profile.name)+', today\'s':'Today\'s'} plan</div><div class="big num">${due} to review, ${nNew} new</div></div>
    ${due+nNew?`<p class="muted">${mins<1?'Less than a minute':'About '+fmtMin(mins)} of cards.</p>`:'<p class="muted">You are done with today\'s cards. Extra practice never hurts.</p>'}
    <button class="btn primary block" data-act="today">${due+nNew?'Start today\'s session':'Practise words I have seen'}</button></section>
  <div class="stats"><div class="stat"><b class="num">${k}<span class="muted small"> / ${V.length}</span></b><span>words you know</span></div>
    <div class="stat"><b class="num">${streak()}</b><span>day streak</span></div><div class="stat"><b class="num">${acc==null?'–':acc+'%'}</b><span>card accuracy</span></div></div>
  <div class="bar" role="img" aria-label="${k} of ${V.length} words known">${bars(V)}</div>
  <section class="sec"><h2>Today's checklist: ${tasks.filter(x=>x.d).length} of ${tasks.length}</h2><div class="card todo">${tasks.map(x=>`<div class="todo-row ${x.d?'done':''}"><span class="tick">✓</span><div class="t">${x.t}<small>${x.s}</small></div></div>`).join('')}</div></section>
  ${weak.length?`<section class="sec"><h2>Weak spots</h2><div class="card"><div class="weak">${weak.map(v=>`<span>${esc(v.h)}</span>`).join('')}</div><div style="height:12px"></div><button class="btn block" data-act="weak">Drill weak words</button></div></section>`:''}
  </div><div class="hc">
  <section class="sec"><h2>Topics</h2>${LISTS.map((x,i)=>{const a=inList(x.k);return `<button class="lesson" data-act="topic" data-k="${esc(x.k)}"><div class="lt"><span class="ln">${x.own?'+':i+1}</span><span class="nm">${esc(x.t)}</span><span class="ct num">${known(a)}/${a.length}</span></div><div class="bar thin">${bars(a)}</div></button>`}).join('')}</section>
  <section class="sec"><h2>More</h2><div class="row wrap">${PK.grammar.length?'<button class="btn" data-act="grammar">Grammar basics</button>':''}<button class="btn" data-act="tab" data-v="add">+ Add words</button></div></section>
  </div></div>`)}

/* ---------- CARDS ---------- */
function vCards(){if(!V.length)return mount(top_('Flash cards')+emptyCard());
  const a=pool(),due=dueNow(a).length,un=unseen(a).length,wk=a.filter(isWeak).length,sn=a.filter(v=>seen(v.id)).length;
  mount(`${top_('Flash cards')}<section class="sec"><h2>Which words</h2>${scopeChips()}</section>
  <section class="sec"><h2>Card style</h2><div class="seg" role="group" aria-label="Card style">${[['auto','Auto'],['see',PK.name+' first'],['recall','English first'],['listen','Listen']].map(x=>`<button aria-pressed="${S.set.dir===x[0]}" data-act="dir" data-d="${x[0]}">${esc(x[1])}</button>`).join('')}</div>
    <p class="small muted">Auto starts easy and gets harder as a word sticks.</p></section>
  <section class="sec"><h2>Start</h2><button class="btn primary block" data-act="study" data-m="due" ${due?'':'disabled'}>Review due cards (${due})</button>
    <button class="btn block" data-act="study" data-m="new" ${un?'':'disabled'}>Learn new words (${un} left)</button>
    <button class="btn block" data-act="study" data-m="cram" ${sn?'':'disabled'}>Practise words I have seen (${sn})</button>
    <button class="btn block" data-act="study" data-m="weak" ${wk?'':'disabled'}>Weak words only (${wk})</button></section>`)}
function startStudy(m,items){items=items||pool();let q;const due=dueNow(items),nw=unseen(items);
  if(m==='due')q=due.slice(0,60).map(v=>({id:v.id}));
  else if(m==='new')q=nw.slice(0,15).map(v=>({id:v.id,intro:true}));
  else if(m==='weak')q=shuffle(items.filter(isWeak)).slice(0,30).map(v=>({id:v.id}));
  else if(m==='cram')q=shuffle(items.filter(v=>seen(v.id))).slice(0,30).map(v=>({id:v.id}));
  else{const n=nw.slice(0,Math.max(0,target()-L().new)),d=due.slice(0,60);q=[];let i=0,j=0;while(i<d.length||j<n.length){for(let k=0;k<2&&i<d.length;k++)q.push({id:d[i++].id});if(j<n.length)q.push({id:n[j++].id,intro:true})}}
  if(!q.length){toast('Nothing to practise here yet. Learn some new words first.');return}
  ST={q,done:0,ok:0,bad:0,missed:[],flip:false,m,t0:Date.now(),spoken:null};go('study')}
function dirFor(c){if(c.intro)return'see';const d=S.set.dir;if(d!=='auto')return d;const b=seen(c.id)?P.cards[c.id].b:0;return b<=1?'see':b<=3?pick(['see','recall']):pick(['recall','listen','recall'])}
function vStudy(){if(!ST)return go('home');if(!ST.q.length)return endStudy();
  const c=ST.q[0],v=BYID[c.id];if(!v){ST.q.shift();return vStudy()}if(!c.dir)c.dir=dirFor(c);
  const intro=!!c.intro,rev=ST.flip||intro,d=c.dir,ex=v.x?{p:v.x,e:''}:EX[v.id],left=ST.q.length;
  const face=rev||d==='see'?`<span class="g ${size(v.h)}" lang="${esc(PK.tts)}" dir="auto">${esc(v.h)}</span>`:d==='recall'?`<div>${v.em?`<div class="em">${v.em}</div>`:''}<div class="en">${esc(v.e)}</div></div>`:'<span class="em">🔊</span>';
  mount(`<div class="topline"><button class="icon" data-act="stop" aria-label="End session">✕</button><div class="bar"><i class="k" style="width:${100*ST.done/(ST.done+left)}%"></i></div><span class="score">${left} left</span></div>
  <section class="card fc ${rev?'flip':''}">
    <div class="row" style="width:100%;justify-content:space-between"><span class="tag">${intro?'New word':esc(lname(v.l))}</span>${boxes(v.id)}</div>
    <div class="face" ${rev?'':'data-act="flip"'}>${face}</div>
    <div class="info">${rev?`<div class="e">${v.em?v.em+' ':''}${esc(v.e)}${gTag(v)}</div>${v.pl?`<div class="x">plural: <b>${esc(v.pl)}</b></div>`:''}${ex?`<div class="x"><b>${esc(ex.p)}</b>${ex.e?'<br>'+esc(ex.e):''}</div>`:''}`
      :`<div class="hint">${d==='see'?'What does it mean? Say it aloud first.':d==='recall'?`How do you say it in ${esc(PK.name)}?`:'Listen. What does it mean?'}</div>`}</div>
    ${rev||d!=='recall'?say(v.h,'Hear it'):''}</section>
  ${intro?'<button class="btn primary block" data-act="intro">Got it, next</button>':rev?'<div class="rate"><button class="btn bad" data-act="rate" data-ok="0">Missed it</button><button class="btn good" data-act="rate" data-ok="1">I knew it</button></div>':'<button class="btn primary block" data-act="flip">Show answer</button>'}
  <p class="tiny muted dx" style="text-align:center">Keys: space to flip, ← missed, → knew it, P to play</p>`);
  const key=c.id+d+rev;if(ST.spoken!==key){ST.spoken=key;if(!rev&&d==='listen'||rev&&S.set.autoSpeak)speak(v.h)}}
function rate(ok){if(!ST||!ST.flip)return;const c=ST.q.shift();grade(c.id,ok,ST.m==='cram'||ST.m==='weak');
  if(ok){ST.ok++;ST.done++}else{ST.bad++;if(!ST.missed.includes(c.id))ST.missed.push(c.id);ST.q.splice(Math.min(ST.q.length,3),0,{id:c.id,dir:'see'})}
  ST.flip=false;ST.spoken=null;vStudy()}
function introNext(){const c=ST.q.shift();ST.q.splice(Math.min(ST.q.length,4),0,{id:c.id,dir:'see'});ST.spoken=null;vStudy()}
const missRow=(h,e,p)=>`<div class="miss-row"><span class="h">${esc(h)}</span><span class="m">${esc(e)}</span>${p===false?'':say(h)}</div>`;
function endStudy(){const s=ST,m=(Date.now()-s.t0)/6e4;ST=null;L().t+=m;save();
  mount(`${top_('Session done')}<section class="card res"><div class="big num">${s.ok}</div><div class="muted">cards right, ${s.bad} missed, ${fmtMin(m)}</div></section>
  ${s.missed.length?`<section class="sec"><h2>You missed</h2><div class="card miss">${s.missed.map(i=>BYID[i]).filter(Boolean).map(v=>missRow(v.h,v.e)).join('')}</div></section>`:''}
  <div class="rate"><button class="btn primary" data-act="quizseen">Quiz me on these words</button><button class="btn" data-act="tab" data-v="home">Back to today</button></div>`)}

/* ---------- TOPICS ---------- */
function vTopics(){if(!V.length)return mount(top_('Topics')+emptyCard());
  mount(`${top_('Topics')}<p class="muted">Read a topic first, then practise just those words.</p><div class="tgrid">${LISTS.map((l,i)=>{const a=inList(l.k);
    return `<button class="lesson" data-act="topic" data-k="${esc(l.k)}"><div class="lt"><span class="ln">${l.own?'+':i+1}</span><span class="nm">${esc(l.t)}</span><span class="ct num">${P.read[l.k]?'✓ ':''}${a.length}</span></div><div class="small muted">${esc(a.slice(0,4).map(v=>v.h).join(', '))}</div></button>`}).join('')}</div>`)}
function vTopic(){const i=LISTS.findIndex(l=>l.k===vp.k);if(i<0)return go('topics');const l=LISTS[i],a=inList(l.k);
  mount(`<div class="top"><button class="btn sm" data-act="tab" data-v="topics">← Topics</button><div class="sp"></div><span class="small muted">${i+1} of ${LISTS.length}</span></div>
  <section class="card"><h1 style="font-size:22px">${esc(l.t)}</h1><p class="small muted" style="margin-top:4px">${plural(a.length,'word')}. Tap a word to hear it and say it aloud.</p></section>
  <div class="row wrap"><button class="btn primary" data-act="topic-cards" data-k="${esc(l.k)}">Flash cards</button><button class="btn" data-act="topic-quiz" data-k="${esc(l.k)}">Quiz</button><button class="btn" data-act="addto" data-k="${esc(l.k)}">+ Add words</button></div>
  <div class="wgrid">${a.map(v=>`<button class="wc" data-act="say" data-t="${esc(v.h)}" aria-label="Play ${esc(v.h)}, ${esc(v.e)}">${v.em?`<span class="wem">${v.em}</span>`:''}<span class="wh" lang="${esc(PK.tts)}" dir="auto">${esc(v.h)}</span><span class="we">${esc(v.e)}${v.g?` (${v.g})`:''}</span>${v.pl?`<span class="tiny muted">${esc(v.pl)}</span>`:''}</button>`).join('')}</div>
  <div class="row wrap"><button class="btn sm" data-act="topic" data-k="${esc((LISTS[i-1]||l).k)}" ${i?'':'disabled'}>← Previous</button><div class="sp"></div><button class="btn sm" data-act="read" data-k="${esc(l.k)}" aria-pressed="${!!P.read[l.k]}">${P.read[l.k]?'✓ Read':'Mark as read'}</button><div class="sp"></div><button class="btn sm" data-act="topic" data-k="${esc((LISTS[i+1]||l).k)}" ${i<LISTS.length-1?'':'disabled'}>Next →</button></div>`)}

/* ---------- QUIZ ---------- */
const arts=()=>PK.articleQuiz||[];
const qtypes=()=>[['mix','Mixed','A bit of everything'],['meaning',PK.name+' to English','See the word, pick the meaning'],['word','English to '+PK.name,'See the meaning, pick the word'],['listen','Listening','Hear it, pick the word'],
  ...(arts().length?[['article','Articles: '+arts().join(', '),'Pick the right "the" for each noun']]:[]),...(PK.sentences.length?[['cloze','Fill the gap','Complete the sentence']]:[]),
  ['type','Type the word','See the English, write it yourself'],['hear','Listen and type','Write what you hear'],...(PK.sentences.length?[['build','Sentence builder','Put the words in order']]:[])];
function quizItems(){const a=pool();if(S.set.weak)return a.filter(isWeak);if(S.set.learned){const b=a.filter(v=>seen(v.id));if(b.length>=4)return b}return a}
function quizNote(){const n=quizItems().length,a=pool();if(S.set.weak)return n?`The quiz will use ${plural(n,'weak word')}.`:'No weak words here at the moment.';
  return S.set.learned&&n===a.length&&a.some(v=>!seen(v.id))?'You have not learned enough words here yet, so the quiz uses all of them.':`The quiz will use ${plural(n,'word')}.`}
function vQuiz(){if(!V.length)return mount(top_('Quiz')+emptyCard());
  mount(`${top_('Quiz')}<section class="sec"><h2>Which words</h2>${scopeChips()}<div class="chips"><button class="chip" aria-pressed="${S.set.learned&&!S.set.weak}" data-act="learnedonly">Words I have learned</button><button class="chip" aria-pressed="${S.set.weak}" data-act="weakonly">Weak words only</button></div><p class="small muted">${quizNote()}</p></section>
  <section class="sec"><h2>Length</h2><div class="seg">${[10,20,40].map(n=>`<button aria-pressed="${S.set.len===n}" data-act="len" data-n="${n}">${n} questions</button>`).join('')}</div></section>
  <section class="sec"><h2>Pick a drill</h2><div class="paper">${qtypes().map(t=>`<button class="paper-row" data-act="qstart" data-t="${t[0]}"><span class="t"><b>${esc(t[1])}</b><small>${esc(t[2])}</small></span><span class="tag">Start</span></button>`).join('')}</div></section>`)}
const rank=items=>shuffle(items).map(v=>({v,s:(seen(v.id)?P.cards[v.id].b:1.5)+Math.random()*3})).sort((a,b)=>a.s-b.s).map(o=>o.v);
/* wrong answers: same topic and similar shape first, never a second right answer */
function distract(it,n,key){const parts=s=>s.toLowerCase().split(/[,;(]/).map(x=>x.trim()).filter(Boolean),mine=new Set(parts(it.e));
  const c=V.filter(v=>v.id!==it.id&&!parts(v.e).some(x=>mine.has(x))).map(v=>({v,s:(v.l===it.l?1.5:0)+(!!v.a===!!it.a?1:0)+Math.random()*2})).sort((a,b)=>b.s-a.s);
  const out=[],used=new Set([key(it)]);for(const o of c){const k=key(o.v);if(used.has(k))continue;used.add(k);out.push(o.v);if(out.length>=n)break}return out}
function mkQ(v,t){
  if(t==='article'){const a=v.a;if(!arts().includes(a))return null;const o=arts();return{id:v.id,type:t,pr:{big:'＿ '+v.b,sm:v.e,tag:'Which article?'},opts:o.map(x=>({t:x,hz:1})),a:o.indexOf(a)}}
  if(t==='cloze'){const ss=PK.sentences.filter(s=>s.m.some(m=>m[2]===v.id));if(!ss.length)return null;const s=pick(ss),m=s.m.find(x=>x[2]===v.id),ans=s.p.substr(m[0],m[1]);
    const ds=distract(v,8,x=>x.b).map(x=>x.b).filter(x=>!flat(s.p).split(' ').includes(flat(x))).slice(0,3);const low=x=>m[0]===0?cap(x):x;const o=shuffle([ans,...ds.map(low)]);
    return{id:v.id,type:t,pr:{sent:s.p.slice(0,m[0])+'＿＿＿'+s.p.slice(m[0]+m[1]),sm:s.e,tag:'Fill the gap'},opts:o.map(x=>({t:x,hz:1})),a:o.indexOf(ans),full:s}}
  const ds=distract(v,3,t==='meaning'?x=>x.e:x=>x.h);if(ds.length<1)return null;const o=shuffle([v,...ds]),a=o.indexOf(v);
  if(t==='meaning')return{id:v.id,type:t,pr:{big:v.h,tag:'What does it mean?'},opts:o.map(x=>({t:x.e})),a};
  if(t==='word')return{id:v.id,type:t,pr:{big:v.e,txt:1,em:v.em,tag:`How do you say it in ${PK.name}?`},opts:o.map(x=>({t:x.h,hz:1})),a};
  return{id:v.id,type:'listen',pr:{audio:v.h,tag:'Which word did you hear?'},opts:o.map(x=>({t:x.h,hz:1})),a}}
function makeQuiz(type,items,n){const r=rank(items),qs=[],base=['meaning','word','listen'].concat(arts().length?['article']:[],PK.sentences.length?['cloze']:[]);
  for(let i=0;qs.length<n&&i<r.length*4;i++){const v=r[i%r.length];if(qs.length&&qs[qs.length-1].id===v.id&&r.length>1)continue;
    const q=type==='mix'?(mkQ(v,pick(base))||mkQ(v,pick(['meaning','word','listen']))):mkQ(v,type);if(q)qs.push(q)}
  return qs}
function startQuiz(type,items){
  if(type==='build')return startBuild(items);
  items=items||quizItems();
  if(V.length<4){toast('Add at least four words first');return}
  if(type==='article'){const f=a=>a.filter(v=>arts().includes(v.a));items=f(items).length>=4?f(items):f(pool())}
  if(type==='cloze'){const f=a=>a.filter(v=>EX[v.id]);items=f(items).length>=4?f(items):f(pool())}
  if(!items.length){toast(S.set.weak?'No weak words here. Turn off "Weak words only".':'No words for this drill. Pick more topics.');return}
  if(type==='type'||type==='hear'){TY={mode:type,qs:rank(items).slice(0,S.set.len),i:0,ok:0,missed:[],res:null,t0:Date.now(),items};return go('type')}
  const qs=makeQuiz(type,items,Math.min(S.set.len,Math.max(4,items.length*2)));if(!qs.length){toast('Not enough words for this drill');return}
  QZ={qs,i:0,ok:0,missed:[],ans:null,type,t0:Date.now(),items,spoken:-1};go('qz')}
const head=(i,n,ok)=>`<div class="topline"><button class="icon" data-act="stop" aria-label="End">✕</button><div class="bar"><i class="k" style="width:${100*i/n}%"></i></div><span class="score">${Math.min(i+1,n)}/${n}, ${ok} right</span></div>`;
function vQz(){if(!QZ)return go('quiz');if(QZ.i>=QZ.qs.length)return go('qres');
  const q=QZ.qs[QZ.i],v=BYID[q.id],done=QZ.ans!==null,pr=q.pr,good=done&&QZ.ans===q.a;
  const two=q.opts.every(o=>o.t.length<13);
  mount(`${head(QZ.i,QZ.qs.length,QZ.ok)}<section class="card q-prompt"><span class="muted small">${esc(pr.tag)}</span>
    ${pr.audio?`<button class="play" data-act="say" data-t="${esc(pr.audio)}">🔊 Play again</button>`:''}${pr.em?`<div style="font-size:44px;line-height:1">${pr.em}</div>`:''}
    ${pr.big?`<div class="big ${pr.txt?'txt':''}" dir="auto">${esc(pr.big)}</div>`:''}${pr.sent?`<div class="sent">${esc(pr.sent)}</div>`:''}${pr.sm?`<div class="sm">${esc(pr.sm)}</div>`:''}</section>
  <div class="opts ${two?'two':''}">${q.opts.map((o,i)=>`<button class="opt ${done?(i===q.a?'right':i===QZ.ans?'wrong':''):''}" data-act="pick" data-i="${i}" ${done?'disabled':''}><span class="k">${'ABCDEF'[i]}</span><span class="tx ${o.hz?'hz':''}" dir="auto">${esc(o.t)}</span></button>`).join('')}</div>
  ${done?`<div class="fb ${good?'ok':'no'}" role="status"><span class="h">${good?'✓':'✗'}</span><div class="m">${q.full?`<b>${esc(q.full.p)}</b>${esc(q.full.e)}`:`<b>${esc(v.h)}</b>${esc(v.e)}${v.pl?`, plural ${esc(v.pl)}`:''}`}</div>${say(q.full?q.full.p:v.h)}</div>
    <button class="btn primary block" data-act="qnext">${QZ.i+1>=QZ.qs.length?'See results':'Next'}</button>`:''}`);
  if(pr.audio&&!done&&QZ.spoken!==QZ.i){QZ.spoken=QZ.i;speak(pr.audio)}}
function pickOpt(i){if(!QZ||QZ.ans!==null)return;const q=QZ.qs[QZ.i];QZ.ans=i;const ok=i===q.a;if(ok)QZ.ok++;else if(!QZ.missed.includes(q.id))QZ.missed.push(q.id);
  const l=L();l.qn++;if(ok)l.qok++;grade(q.id,ok,true,true);vQz();if(S.set.autoSpeak)speak(q.full?q.full.p:BYID[q.id].h)}
function vQres(){const z=QZ;if(!z)return go('quiz');const n=z.qs.length,ids=z.missed;
  mount(`${top_('Results')}<section class="card res"><div class="big num">${z.ok}/${n}</div><div class="muted">${Math.round(100*z.ok/n)}% right, ${fmtMin((Date.now()-z.t0)/6e4)}</div></section>
  ${ids.length?`<section class="sec"><h2>Look at these again</h2><div class="card miss">${z.type==='build'?ids.map(s=>missRow(s.p,s.e)).join(''):ids.map(i=>BYID[i]).filter(Boolean).map(v=>missRow(v.h,v.e)).join('')}</div></section>`:''}
  <div class="rate">${ids.length&&z.type!=='build'?'<button class="btn primary" data-act="retry">Practise the missed ones</button>':'<button class="btn primary" data-act="again">Go again</button>'}<button class="btn" data-act="tab" data-v="quiz">Other drills</button></div>`)}

/* ---------- TYPE ---------- */
function checkTyped(input,v){const a=norm(input),full=norm(v.h),bare=norm(v.b),fa=flat(input);
  let ok=a===full,art=false,acc=false;
  if(!ok&&v.a&&a===bare){ok=!S.set.article;art=true}
  if(!ok&&!art&&(fa===flat(v.h)||v.a&&fa===flat(v.b))){const noArt=v.a&&fa!==flat(v.h);ok=!S.set.accents&&!(noArt&&S.set.article);acc=true;art=noArt}
  return{ok,note:art&&acc?'Watch the article and the accent.':art?'Learn it with its article.':acc?'Watch the accent.':''}}
function vType(){if(!TY)return go('quiz');
  if(TY.i>=TY.qs.length){QZ={qs:TY.qs,i:0,ok:TY.ok,missed:TY.missed,type:TY.mode,t0:TY.t0,items:TY.items};TY=null;return go('qres')}
  const v=TY.qs[TY.i],r=TY.res,hear=TY.mode==='hear';
  mount(`${head(TY.i,TY.qs.length,TY.ok)}<section class="card q-prompt"><span class="muted small">${hear?'Write what you hear':`Write it in ${esc(PK.name)}${v.a?', with the article if you can':''}`}</span>
    ${hear?`<button class="play" data-act="say" data-t="${esc(v.h)}">🔊 Play again</button>`:`${v.em?`<div style="font-size:44px;line-height:1">${v.em}</div>`:''}<div class="big txt">${esc(v.e)}</div>`}</section>
  <input class="field ${r?(r.ok?'right':'wrong'):''}" id="tyin" type="text" lang="${esc(PK.tts)}" dir="auto" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Your answer" ${r?'readonly':''} value="${r?esc(r.val):''}">
  ${r?`<div class="fb ${r.ok?'ok':'no'}" role="status"><span class="h">${r.ok?'✓':'✗'}</span><div class="m"><b>${esc(v.h)}</b>${esc(v.e)}${r.note?`<br><span class="small">${r.note}</span>`:''}</div>${say(v.h)}</div><button class="btn primary block" data-act="tynext">Next</button>`
   :`${PK.accents?`<div class="keys" role="group" aria-label="Accented letters">${[...PK.accents].map(c=>`<button data-act="key" data-c="${c}">${c}</button>`).join('')}</div>`:''}<button class="btn primary block" data-act="tycheck">Check</button><button class="btn block ghost" data-act="tyskip">I don't know</button>`}`);
  if(!r){const i=$('#tyin');i.focus({preventScroll:true});i.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();tyCheck()}});if(hear&&TY.spoken!==TY.i){TY.spoken=TY.i;speak(v.h)}}
  else{const b=$('[data-act=tynext]');if(b)b.focus({preventScroll:true})}}
function tyCheck(skip){if(!TY||TY.res)return;const v=TY.qs[TY.i],val=skip?'':$('#tyin').value.trim();if(!val&&!skip)return;const c=skip?{ok:false,note:''}:checkTyped(val,v);
  TY.res={...c,val};if(c.ok)TY.ok++;else TY.missed.push(v.id);const l=L();l.qn++;l.ty++;if(c.ok)l.qok++;grade(v.id,c.ok,true,true);vType();if(S.set.autoSpeak)speak(v.h)}

/* ---------- SENTENCE BUILDER ---------- */
const bare=t=>t.replace(/[.,!?;:]+$/,'');
function startBuild(){const sc=P.scope;let ss=PK.sentences.filter(s=>s.p.split(' ').length>=3&&(!sc.length||sc.includes(s.l)));
  if(!ss.length){toast('No sentences in these topics, so here are some from all of them');ss=PK.sentences.filter(s=>s.p.split(' ').length>=3)}
  SB={qs:shuffle(ss).slice(0,Math.min(S.set.len,10)),i:0,ok:0,missed:[],t0:Date.now()};sbLoad();go('build')}
function sbLoad(){const s=SB.qs[SB.i];SB.res=null;SB.put=[];if(!s)return;SB.t=s.p.split(' ').map(bare);let g=0;do{SB.bank=shuffle(SB.t)}while(g++<12&&SB.bank.join()===SB.t.join())}
function vBuild(){if(!SB)return go('quiz');
  if(SB.i>=SB.qs.length){QZ={qs:SB.qs,ok:SB.ok,missed:SB.missed,type:'build',t0:SB.t0};SB=null;return go('qres')}
  const s=SB.qs[SB.i],r=SB.res;
  mount(`${head(SB.i,SB.qs.length,SB.ok)}<section class="card q-prompt"><span class="muted small">Build this sentence in ${esc(PK.name)}</span><div class="big txt">${esc(s.e)}</div></section>
  <div class="slot ${r?(r.ok?'right':'wrong'):''}" aria-label="Your sentence">${SB.put.map((t,k)=>`<button class="tile" data-act="unput" data-k="${k}" ${r?'disabled':''}>${esc(t)}</button>`).join('')||'<span class="muted small">Tap the words below in order. The capital letter starts the sentence.</span>'}</div>
  ${r?`<div class="fb ${r.ok?'ok':'no'}" role="status"><span class="h">${r.ok?'✓':'✗'}</span><div class="m"><b>${esc(s.p)}</b>${r.ok?'':'<span class="small">Word order can be flexible, so another order is sometimes fine too.</span>'}</div>${say(s.p)}</div><button class="btn primary block" data-act="sbnext">${SB.i+1>=SB.qs.length?'See results':'Next'}</button>`
   :`<div class="bank">${SB.bank.map((t,k)=>`<button class="tile" data-act="put" data-k="${k}">${esc(t)}</button>`).join('')}</div><div class="row"><button class="btn sp" data-act="sbclear">Clear</button><button class="btn primary sp" data-act="sbcheck" ${SB.bank.length?'disabled':''}>Check</button></div>`}`)}
function sbCheck(){if(SB.res||SB.bank.length)return;const s=SB.qs[SB.i],ok=SB.put.join(' ')===SB.t.join(' ');SB.res={ok};if(ok)SB.ok++;else SB.missed.push(s);const l=L();l.sb++;l.qn++;if(ok)l.qok++;save();vBuild();if(S.set.autoSpeak)speak(s.p)}

/* ---------- dictionary, loaded the first time it is needed ---------- */
let DIC=null,DICP=null;
function loadDict(){if(DIC)return Promise.resolve(DIC);if(DICP)return DICP;const code=PK.code;if(!PK.dict)return Promise.resolve(null);
  DICP=(window.LDICT[code]?Promise.resolve():loadScript('packs/'+code+'-dict.js')).then(()=>{
    const [a,b]=window.LDICT[code].split('\n#\n'),all=[],m=new Map(),put=(k,e)=>{const x=m.get(k);if(x){if(!x.includes(e))x.push(e)}else m.set(k,[e])};
    a.split('\n').forEach(l=>{const f=l.split('\t');if(f.length<5)return;const h=clean(f[0]),e={h,g:genderOf({h:f[0]}),e:f[1],pl:f[2],r:+f[3],pos:f[4],k:''};e.k=flat(splitArt(h).b);all.push(e);put(e.k,e)});
    const fm=new Map();(b||'').split('\n').forEach(l=>{const i=l.indexOf('\t');if(i>0)fm.set(flat(l.slice(0,i)),(fm.get(flat(l.slice(0,i)))||[]).concat(l.slice(i+1).split(',')))});
    if(PK.code!==code)return null;return DIC={all,m,fm}}).catch(()=>{DICP=null;return null});
  return DICP}
function dictExact(q){if(!DIC)return[];const k=flat(q),b=flat(splitArt(q).b),a=splitArt(q).a;let r=(DIC.m.get(k)||DIC.m.get(b)||[]).slice().sort((x,y)=>x.r-y.r);
  if(a)r=r.filter(e=>flat(e.h)===k).concat(r.filter(e=>flat(e.h)!==k));return r}
function dictSearch(q,n){if(!DIC||!q.trim())return[];const out=[],had=new Set(),add=(e,why)=>{const k=e.h+e.pos;if(!had.has(k)&&out.length<n){had.add(k);out.push({...e,why:why||''})}};
  const ex=dictExact(q),k=flat(splitArt(q).b);ex.forEach(e=>add(e));
  (DIC.fm.get(k)||[]).forEach(l=>(DIC.m.get(flat(l))||[]).forEach(e=>add(e,`"${q.trim().toLowerCase()}" is a form of this`)));
  const ql=q.trim().toLowerCase().replace(/^(to|the|an?) /,''),en=[];
  if(ql.length>1)DIC.all.forEach(e=>{const g=e.e.toLowerCase();if(!g.includes(ql))return;
    const ps=g.split(/[;,]/).map(x=>x.replace(/\(.*?\)/g,'').replace(/^\s*(to|the|an?) /,'').trim()),i=ps.indexOf(ql);
    const s=i===0?0:i>0?1:ps.some(x=>x.split(' ').includes(ql))?2:9;if(s<9)en.push([s*6000+e.r,e])});
  en.sort((a,b)=>a[0]-b[0]).slice(0,n).forEach(x=>add(x[1]));
  if(k.length>1&&out.length<n)DIC.all.filter(e=>e.k.startsWith(k)).sort((a,b)=>a.r-b.r).slice(0,n).forEach(e=>add(e));
  return out}
const short=e=>{const p=e.split('; ');return p.length>1&&(p[0]+p[1]).length<=45?p[0]+'; '+p[1]:p[0]};
let DQ={q:'',r:[]};
function vDict(){if(!PK.dict)return mount(`${top_('Dictionary')}<section class="card"><b>No built-in dictionary for ${esc(PK.name)}</b><p class="small muted" style="margin:6px 0 12px">You can still add words with your own meanings.</p><button class="btn primary block" data-act="tab" data-v="add">Add words</button></section>`);
  mount(`${top_('Dictionary')}<section class="card" style="display:flex;flex-direction:column;gap:12px"><input id="dq" type="search" value="${esc(DQ.q)}" placeholder="${esc(PK.name)} or English word" aria-label="Search the dictionary" autocomplete="off" autocapitalize="off" spellcheck="false" style="width:100%;font-size:18px;padding:12px">
    <div class="f"><label for="dl">Save words to</label>${listSelect('dl')}</div></section><div id="dres" aria-live="polite"></div><p class="small muted">${esc(PK.credit||'')}</p>`);dictShow()}
async function dictShow(){const q=DQ.q.trim(),box=()=>$('#dres');if(!q){box().innerHTML='<p class="muted small">Works with any form you meet, so "mangio" finds "mangiare".</p>';return}
  if(!DIC)box().innerHTML='<p class="muted small">Opening the dictionary…</p>';const d=await loadDict();if(view!=='dict'||DQ.q.trim()!==q||!box())return;
  if(!d){box().innerHTML='<p class="small" style="color:var(--bad)">The dictionary file did not load. Check the connection and try again.</p>';return}
  DQ.r=dictSearch(q,14);box().innerHTML=DQ.r.length?`<div class="dres">${DQ.r.map((e,i)=>{const h=BYID[idOf(e.h)];
    return `<div class="card"><div class="row" style="align-items:flex-start"><div class="sp" style="min-width:0"><div class="word" style="font-size:22px">${esc(e.h)}${e.g?` <span class="mini">(${e.g})</span>`:''}</div><div class="small muted">${esc(e.pos)}${e.pl?', plural '+esc(e.pl):''}${e.why?'. '+esc(e.why):''}</div><div style="margin-top:4px">${esc(e.e)}</div></div>${say(e.h)}</div>
    <div style="margin-top:10px">${h?`<span class="tag">In ${esc(lname(h.l))}</span>`:`<button class="btn sm" data-act="dict-add" data-i="${i}">+ Add</button>`}</div></div>`}).join('')}</div>`:'<p class="muted">No match. You can still add it under My words.</p>'}

/* ---------- MY WORDS ---------- */
const NEW='\u0001new';
let AD={edit:null,imp:null,note:''},sugT=0,sugR=[];
function listSelect(id,sel){sel=sel||P.list||'My words';const own=LISTS.filter(l=>l.own),ks=own.map(l=>l.k);if(!ks.includes('My words'))ks.unshift('My words');if(!ks.includes(sel)&&!PK.topics.some(t=>t.k===sel))ks.push(sel);
  return `<select id="${id}" data-list="1"><optgroup label="My lists">${ks.map(k=>`<option value="${esc(k)}" ${k===sel?'selected':''}>${esc(k)}</option>`).join('')}<option value="${NEW}">New list…</option></optgroup>${PK.topics.length?`<optgroup label="Topics">${PK.topics.map(t=>`<option value="${t.k}" ${t.k===sel?'selected':''}>${esc(t.t)}</option>`).join('')}</optgroup>`:''}</select>`}
/* returns '' when added, otherwise the reason */
function addWord(o){const h=clean(o.h).replace(/\s+/g,' ').slice(0,80),e=String(o.e||'').trim().slice(0,160);if(!h||!e)return'Give both the word and its meaning';
  const id=idOf(h);if(!id)return'That word has no letters in it';if(BYID[id])return`"${h}" is already in ${lname(BYID[id].l)}`;
  const c={h,e,l:o.l||'My words'};if(o.g)c.g=o.g;if(o.pl)c.pl=o.pl.trim().slice(0,80);if(o.x)c.x=o.x.trim().slice(0,200);P.custom.push(c);buildWords();return''}
function vAdd(){const ed=AD.edit!=null?P.custom[AD.edit]:null,c=ed||{h:'',e:'',pl:'',x:'',l:vp.k||P.list||'My words'};
  mount(`${top_(ed?'Edit word':'My words')}
  <form class="card f2" id="af" autocomplete="off" style="align-items:start">
    <div class="f"><label for="a-h">${esc(PK.name)} word or phrase</label><input id="a-h" value="${esc(c.h)}" maxlength="80" lang="${esc(PK.tts)}" dir="auto" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${PK.code==='it'?'il gatto':''}"><div class="sug" id="sug" aria-live="polite"></div></div>
    <div class="f"><label for="a-e">Meaning</label><input id="a-e" value="${esc(c.e)}" maxlength="160" placeholder="${PK.code==='it'?'cat':''}"></div>
    <div class="f"><label for="a-p">Plural (optional)</label><input id="a-p" value="${esc(c.pl||'')}" maxlength="80" autocapitalize="off" spellcheck="false"></div>
    <div class="f"><label for="a-x">Example or note (optional)</label><input id="a-x" value="${esc(c.x||'')}" maxlength="200" spellcheck="false"></div>
    <div class="f"><label for="a-l">List</label>${listSelect('a-l',c.l)}</div>
    <div class="row" style="align-self:end">${ed?'<button type="button" class="btn sp" data-act="edit-cancel">Cancel</button>':''}<button type="submit" class="btn primary sp">${ed?'Save changes':'Add word'}</button></div>
  </form>
  <p class="small muted" id="amsg" role="status">${esc(AD.note)||(PK.dict?'Start typing in '+esc(PK.name)+' or English and pick a match to fill in the rest, or write your own meaning.':'')}</p>
  ${ed?'':`<section class="card"><details ${AD.imp?'open':''}><summary>Add many at once</summary><div class="f" style="margin-top:8px"><label for="imp">One per line: word | meaning. A heading such as "Lesson 3" starts a new list.</label>
    <textarea id="imp" style="min-height:110px;font-size:16px" spellcheck="false" placeholder="${PK.code==='it'?'il gatto | cat&#10;volentieri | gladly&#10;la zanzara':''}"></textarea>
    <div class="row wrap"><button class="btn sm" data-act="imp-read">Check the list</button><span class="small muted">or open a file (.docx, .txt, .md, .csv)</span></div><input type="file" id="impf" accept=".docx,.txt,.md,.csv,.tsv" aria-label="Word list file"><div id="impr">${impHTML()}</div></div></details></section>`}
  <section class="sec"><h2>${P.custom.length?'Your words ('+P.custom.length+')':'You have not added any words yet'}</h2>${P.custom.length?`<div class="card">${P.custom.map((x,i)=>[x,i]).reverse().map(([x,i])=>`<div class="own"><div class="m"><span class="word" style="font-size:18px">${esc(x.h)}</span>${x.g?` <span class="mini">(${x.g})</span>`:''} <span class="tag">${esc(lname(x.l))}</span><br><span class="small muted">${esc(x.e)}</span></div>${say(x.h)}<button class="btn sm" data-act="edit" data-i="${i}" aria-label="Edit ${esc(x.h)}">Edit</button><button class="btn sm bad" data-act="del" data-i="${i}" aria-label="Delete ${esc(x.h)}">✕</button></div>`).join('')}</div>`:''}</section>`);
  AD.g=c.g||'';AD.gh=c.h;
  $('#af').addEventListener('submit',e=>{e.preventDefault();saveForm()});
  $('#a-h').addEventListener('input',suggest);
  const f=$('#impf');if(f)f.addEventListener('change',async()=>{if(!f.files[0])return;try{await readList(await fileText(f.files[0]),/\.(csv|tsv)$/i.test(f.files[0].name))}catch(x){toast(x.message||'Could not read that file')}})}
function saveForm(){const g=k=>$('#'+k).value.trim(),o={h:g('a-h'),e:g('a-e'),pl:g('a-p'),x:g('a-x'),l:$('#a-l').value};if(clean(o.h)===AD.gh)o.g=AD.g;
  if(!o.h||!o.e){$('#amsg').textContent='Give both the word and its meaning.';$(o.h?'#a-e':'#a-h').focus();return}
  if(AD.edit!=null){const i=AD.edit,old=P.custom[i],oid=idOf(old.h);P.custom.splice(i,1);buildWords();const err=addWord(o);
    if(err){P.custom.splice(i,0,old);buildWords();$('#amsg').textContent=err+'.';return}
    P.custom.splice(i,0,P.custom.pop());const nid=idOf(o.h);if(nid!==oid&&P.cards[oid]){P.cards[nid]=P.cards[oid];delete P.cards[oid]}
    buildWords();AD.edit=null;AD.note='Saved '+clean(o.h)+'.';saveNow();return go('add')}
  const err=addWord(o);if(err){$('#amsg').textContent=err+'.';return}
  P.list=o.l;vp={};AD.note=`Added ${clean(o.h)} to ${lname(o.l)}.`;saveNow();render();$('#a-h').focus({preventScroll:true})}
function suggest(){clearTimeout(sugT);sugT=setTimeout(async()=>{const q=$('#a-h')&&$('#a-h').value.trim();const b=$('#sug');if(!b)return;if(!q||q.length<2||!PK.dict){b.innerHTML='';return}
    await loadDict();if(!$('#a-h')||$('#a-h').value.trim()!==q||!$('#sug'))return;sugR=dictSearch(q,5);
    $('#sug').innerHTML=sugR.map((e,i)=>`<button type="button" data-act="sug" data-i="${i}"><b class="word">${esc(e.h)}</b>${BYID[idOf(e.h)]?' <span class="tag">already added</span>':''}<small>${esc(short(e.e))}</small></button>`).join('')},160)}
/* import */
const u8=b=>new TextDecoder('utf-8').decode(b);
async function docxText(file){const buf=new Uint8Array(await file.arrayBuffer()),bad=new Error('That is not a .docx file. In Word, use Save As .docx.');if(buf[0]!==0x50)throw bad;
  const dv=new DataView(buf.buffer);let e=buf.length-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw bad;
  const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true),xml=null;
  for(let i=0;i<n;i++){const me=dv.getUint16(p+10,true),cs_=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),el=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lh=dv.getUint32(p+42,true);
    if(u8(buf.subarray(p+46,p+46+nl))==='word/document.xml'){const s=lh+30+dv.getUint16(lh+26,true)+dv.getUint16(lh+28,true),d=buf.subarray(s,s+cs_);xml=me===0?u8(d):u8(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());break}
    p+=46+nl+el+cl}
  if(xml==null)throw bad;
  return xml.replace(/<w:tc[ >][\s\S]*?<\/w:tc>/g,m=>m.replace(/<\/w:p>/g,' ')+'\t').replace(/<\/w:tr>|<\/w:p>|<w:br\/>/g,'\n').replace(/<w:tab\/>/g,'\t').replace(/<[^>]+>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&')}
const fileText=f=>/\.docx$/i.test(f.name)?docxText(f):f.text();
function csvCells(l){const o=[];let c='',q=false;for(let i=0;i<l.length;i++){const x=l[i];if(q){if(x==='"'){if(l[i+1]==='"'){c+='"';i++}else q=false}else c+=x}else if(x==='"'&&!c)q=true;else if(x===','||x==='\t'||x===';'&&!l.includes(',')){o.push(c);c=''}else c+=x}o.push(c);return o.map(x=>x.trim())}
async function readList(text,csv){await loadDict();const items=[],had=new Set();let list=null;
  text.split(/\r?\n/).forEach((raw,ln)=>{let l=raw.trim();if(!l||/^[|\s:\-–=_]+$/.test(l))return;
    const hd=/^#+\s*(.+)$/.exec(l)||(l.length<60&&!/[|\t]/.test(l)&&/^((?:lesson|lecture|unit|class|chapter|lezione|unità|lección|leçon|lektion)\s*\d+.*)$/i.exec(l));if(hd&&!csv){list=hd[1].replace(/[:\s]+$/,'').slice(0,40);return}
    let c;if(csv)c=csvCells(l);else{l=l.replace(/^(?:[-*+•>]|\d+[.)])\s+/,'').replace(/^\||\|$/g,'').trim();c=l.split(/\s*[|\t]\s*/);if(c.length<2)c=l.split(/\s+[-–—=]\s+|\s*[=:]\s+/);if(c.length<2&&!dictExact(l).length&&(l.match(/,/g)||[]).length===1)c=l.split(/\s*,\s*/)}
    c=c.map(x=>x.trim());if(!c[0]||ln===0&&/^(word|term|front|vocabulary)$/i.test(c[0])||c[0].toLowerCase()===PK.name.toLowerCase()&&ln===0)return;
    const id=idOf(clean(c[0]));if(!id||had.has(id))return;had.add(id);let it={h:clean(c[0]),e:c[1]||'',pl:'',x:'',g:'',l:list};const d=dictExact(c[0])[0];
    if(!it.e&&d)it={...it,h:d.h,e:short(d.e),pl:d.pl,g:d.g};
    it.have=!!BYID[idOf(it.h)];items.push(it)});
  AD.imp=items;$('#impr').innerHTML=impHTML();$('#impr').scrollIntoView({block:'nearest'})}
function impHTML(){const a=AD.imp;if(!a)return'';const ok=a.filter(x=>x.e&&!x.have),no=a.filter(x=>!x.e&&!x.have),have=a.filter(x=>x.have).length;
  return `<p class="small" role="status"><b>${plural(ok.length,'new word')}</b> found${have?`, ${have} already in the app`:''}${no.length?`, ${no.length} without a meaning (${esc(no.slice(0,5).map(x=>x.h).join(', '))})`:''}.</p>`+
   (ok.length?`${ok.map(x=>`<label class="toggle"><span><b class="word">${esc(x.h)}</b>${x.l?` <span class="tag">${esc(x.l)}</span>`:''}<br><span class="small muted">${esc(x.e)}</span></span><input type="checkbox" class="impc" data-i="${a.indexOf(x)}" checked style="width:22px;height:22px;flex:none"></label>`).join('')}<div class="f"><label for="i-l">Words without a heading go to</label>${listSelect('i-l')}</div><button class="btn primary block" style="margin-top:10px" data-act="imp-add">Add the ticked words</button>`:'')}

/* ---------- sheets and settings ---------- */
function openGrammar(){sheet(`<h2>${esc(PK.name)} grammar basics</h2>${PK.grammar.map(g=>`<div class="gr"><h3>${esc(g.t)}</h3><div class="pat">${g.p.split(' · ').map(esc).join('<br>')}</div>${g.e.map(x=>`<div class="eg"><b>${esc(x[0])}</b> ${esc(x[1])}</div>`).join('')}${g.n?`<div class="small">${esc(g.n)}</div>`:''}</div>`).join('')}<button class="btn block" data-act="closesheet">Close</button>`)}
const SPOKEN=[['Arabic','ar-SA'],['Chinese','zh-CN'],['Dutch','nl-NL'],['English','en-GB'],['French','fr-FR'],['German','de-DE'],['Greek','el-GR'],['Hindi','hi-IN'],['Japanese','ja-JP'],['Korean','ko-KR'],['Marathi','mr-IN'],['Polish','pl-PL'],['Portuguese','pt-PT'],['Portuguese (Brazil)','pt-BR'],['Russian','ru-RU'],['Spanish','es-ES'],['Spanish (Latin America)','es-MX'],['Swedish','sv-SE'],['Turkish','tr-TR'],['Other','']];
function openLangs(){const all=window.PACKLIST.map(p=>({...p,n:p.words})).concat(S.langs.map(l=>({...l,own:1,n:((S.L[l.code]||{}).custom||[]).length})));
  sheet(`<h2>Languages</h2><div class="paper">${all.map(l=>`<div class="row"><button class="paper-row" data-act="setlang" data-c="${esc(l.code)}" ${l.code===S.cur?'aria-current="true" style="border-color:var(--accent)"':''}><span style="font-size:24px">${l.flag||''}</span><span class="t"><b>${esc(l.name)}</b><small>${l.own?plural(l.n,'word')+' of your own':l.n+' built-in words'}</small></span>${l.code===S.cur?'<span class="tag">Now</span>':''}</button>${l.own?`<button class="btn sm bad" data-act="dellang" data-c="${esc(l.code)}" aria-label="Delete ${esc(l.name)}">✕</button>`:''}</div>`).join('')}</div>
  <div class="card" style="display:flex;flex-direction:column;gap:12px"><b>Start another language</b><p class="small muted">It starts empty and you add the words. Cards and quizzes work the same way.</p>
   <div class="f"><label for="nl-v">Language and voice</label><select id="nl-v">${SPOKEN.map(x=>`<option value="${x[1]}">${x[0]}</option>`).join('')}</select></div><div class="f"><label for="nl-n">Name (optional)</label><input id="nl-n" maxlength="30" placeholder="Same as above"></div>
   <button class="btn" data-act="newlang">Add language</button></div><button class="btn block ghost" data-act="closesheet">Close</button>`)}
function openGoal(){const g=P.goal;sheet(`<h2>Your ${esc(PK.name)} goal</h2><div class="f"><label for="g-p">New words a day</label><select id="g-p">${[5,8,10,15,20,30,0].map(n=>`<option value="${n}" ${g.per===n?'selected':''}>${n||'Work it out from the date'}</option>`).join('')}</select></div>
  <div class="f"><label for="g-l">What for (optional)</label><input id="g-l" maxlength="30" value="${esc(g.label)}" placeholder="trip to Rome"></div><div class="f"><label for="g-d">Date (optional)</label><input id="g-d" type="date" value="${esc(g.date)}"></div>
  <div class="row"><button class="btn sp" data-act="closesheet">Cancel</button><button class="btn primary sp" data-act="goal-save">Save goal</button></div>`)}
function vMe(){const s=S.set,on=(o,v)=>`<button class="chip" aria-pressed="${v}" data-act="opt" data-o="${o}">${v?'On':'Off'}</button>`;
  const PAL=[['amber','Amber','#9A5200'],['jade','Jade','#0F6E7A'],['indigo','Indigo','#1D4FB8'],['plum','Plum','#8A2F78'],['rose','Rose','#B5264B'],['ink','Ink','#2B3440']],plain=s.theme==='paper'||s.theme==='glass';
  mount(`<div class="top"><button class="btn sm" data-act="back">← Back</button><div class="sp"></div><b>Settings</b></div><div class="card page">
  <div class="f"><label for="pf-n">Your name</label><input id="pf-n" value="${esc(S.profile.name)}" maxlength="40" autocomplete="name"></div><p class="small muted">Everything is saved in this browser only. There is no account.</p>
  <h3 class="sec3">Theme</h3><div class="chips">${[['auto','Auto'],['light','Light'],['dark','Dark'],['paper','Paper'],['glass','Glass']].map(a=>`<button class="chip" aria-pressed="${s.theme===a[0]}" data-act="theme" data-t="${a[0]}">${a[1]}</button>`).join('')}</div>
  ${plain?'':`<div class="chips">${PAL.map(a=>`<button class="chip" aria-pressed="${s.accent===a[0]}" data-act="accent" data-a="${a[0]}"><span class="swatch" style="background:${a[2]}"></span>${a[1]}</button>`).join('')}</div>`}
  <h3 class="sec3">Study</h3><div class="toggle"><span>Goal<br><span class="small muted">${esc(goalTxt())}</span></span><button class="btn sm" data-act="goal">Edit goal</button></div>
  <div class="toggle"><span>Speak words automatically</span>${on('autoSpeak',s.autoSpeak)}</div>
  <div class="toggle"><span>Speech speed</span><div class="seg" style="min-width:190px">${[[.75,'Slow'],[1,'Normal'],[1.2,'Fast']].map(a=>`<button aria-pressed="${s.rate===a[0]}" data-act="speed" data-r="${a[0]}">${a[1]}</button>`).join('')}</div></div>
  <div class="toggle"><span>Accents must be right when typing</span>${on('accents',s.accents)}</div>${(PK.articles||[]).length?`<div class="toggle"><span>Article must be typed with a noun</span>${on('article',s.article)}</div>`:''}
  <p class="small muted">${AU.size?`Recorded audio is included for every built-in word and sentence. `:''}Words you add use ${voice?'the voice on this device: '+esc(voice.name):`an online Google voice, because this device has no ${esc(PK.name)} voice. Add one in the device's speech settings`}.</p>
  ${PK.hello?`<button class="btn block" data-act="say" data-t="${esc(PK.test||PK.hello)}">🔊 Test the sound</button>`:''}
  <h3 class="sec3">Backup</h3><p class="small muted">Use this to move your words and progress to another device. Restoring replaces what is here.</p>
  <div class="row wrap">${FRAMED?'':'<button class="btn sm" data-act="bk-file">Download backup</button>'}<button class="btn sm" data-act="bk-copy">Copy as text</button></div>
  <div class="f"><label for="bk">Restore: paste backup text, or choose the file</label><textarea id="bk" spellcheck="false"></textarea><input type="file" id="bkf" accept=".json,.txt" aria-label="Backup file"><button class="btn sm" data-act="bk-restore">Restore</button></div>
  <h3 class="sec3">About</h3><p class="small muted">Language Practice Sheet, developed by Kamil Nadaf.<br>MIT License, © 2026 Kamil Nadaf.<br>${esc(PK.credit||'')}</p>
  <div class="row wrap"><button class="btn sm bad" data-act="reset">Reset ${esc(PK.name)} progress</button></div></div>`);
  $('#pf-n').addEventListener('input',e=>{S.profile.name=e.target.value.trim();save()});
  $('#bkf').addEventListener('change',async e=>{const f=e.target.files[0];if(f)$('#bk').value=await f.text()})}

/* ---------- actions ---------- */
let arm=null;
const twice=(b,key,txt,fn)=>{if(arm===key){arm=null;return fn()}arm=key;const o=b.textContent;b.textContent=txt;setTimeout(()=>{if(arm===key){arm=null;if(b.isConnected)b.textContent=o}},4000)};
const keep=f=>{const y=scrollY;f();window.scrollTo(0,y)};
const A={
  tab(d){closeSheet();ST=QZ=TY=SB=null;AD={edit:null,imp:null,note:''};go(d.v)},
  stop(){ST=QZ=TY=SB=null;go('home')},say(d){speak(d.t)},
  langs(){openLangs()},setlang(d){if(d.c===S.cur)return closeSheet();S.cur=d.c;saveNow();DQ={q:'',r:[]};AD={edit:null,imp:null,note:''};boot()},
  newlang(){const s=$('#nl-v'),nm=$('#nl-n').value.trim()||(s.value?s.options[s.selectedIndex].text:'');if(!nm){toast('Give the language a name');$('#nl-n').focus();return}
    const code='my-'+Date.now().toString(36);S.langs.push({code,name:nm,tts:s.value});S.L[code]=newLang();S.cur=code;saveNow();DQ={q:'',r:[]};boot()},
  dellang(d,b){const l=S.langs.find(x=>x.code===d.c);twice(b,'dl'+d.c,'Delete '+l.name+' and its words?',()=>{S.langs=S.langs.filter(x=>x.code!==d.c);delete S.L[d.c];const was=S.cur===d.c;if(was)S.cur=window.PACKLIST[0].code;saveNow();if(was)boot().then(openLangs);else openLangs()})},
  goal(){openGoal()},'goal-save'(){const g=P.goal;g.per=+$('#g-p').value;g.label=$('#g-l').value.trim();g.date=$('#g-d').value;if(!g.per&&!g.date){g.per=10;toast('No date set, so 10 words a day')}L().target=0;saveNow();closeSheet();keep(render)},
  grammar(){openGrammar()},closesheet(){closeSheet()},
  settings(){prev=[view,vp];go('me')},back(){go(prev[0],prev[1])},
  today(){const m=dueNow(V).length||unseen(V).length&&target()>L().new?'today':'cram';startStudy(m,V)},weak(){startStudy('weak',V)},study(d){startStudy(d.m)},
  flip(){if(ST&&!ST.flip){ST.flip=true;vStudy()}},rate(d){rate(d.ok==='1')},intro(){introNext()},
  quizseen(){startQuiz('mix',V.filter(v=>seen(v.id)).sort((a,b)=>P.cards[b.id].last-P.cards[a.id].last).slice(0,20))},
  scope(d){const k=d.k,i=P.scope.indexOf(k);if(!k)P.scope=[];else if(i>=0)P.scope.splice(i,1);else P.scope.push(k);save();keep(render)},
  dir(d){S.set.dir=d.d;save();keep(render)},len(d){S.set.len=+d.n;save();keep(render)},weakonly(){S.set.weak=!S.set.weak;save();keep(render)},learnedonly(){if(S.set.weak)S.set.weak=false,S.set.learned=true;else S.set.learned=!S.set.learned;save();keep(render)},
  topic(d){go('topic',{k:d.k})},read(d){P.read[d.k]=!P.read[d.k];save();keep(render)},
  'topic-cards'(d){const a=inList(d.k);startStudy(unseen(a).length?'new':dueNow(a).length?'due':'cram',a)},'topic-quiz'(d){startQuiz('mix',inList(d.k))},addto(d){AD={edit:null,imp:null,note:''};go('add',{k:d.k})},
  qstart(d){startQuiz(d.t)},pick(d){pickOpt(+d.i)},qnext(){QZ.i++;QZ.ans=null;vQz();window.scrollTo(0,0)},
  retry(){const a=QZ.missed.map(i=>BYID[i]).filter(Boolean);startQuiz(QZ.type==='type'||QZ.type==='hear'?QZ.type:'mix',a)},again(){startQuiz(QZ.type,QZ.items)},
  tycheck(){tyCheck()},tyskip(){tyCheck(true)},tynext(){TY.i++;TY.res=null;vType()},
  key(d){const i=$('#tyin'),a=i.selectionStart,b=i.selectionEnd;i.value=i.value.slice(0,a)+d.c+i.value.slice(b);i.focus();i.setSelectionRange(a+1,a+1)},
  put(d){if(!SB.res){SB.put.push(SB.bank.splice(+d.k,1)[0]);vBuild()}},unput(d){if(!SB.res){SB.bank.push(SB.put.splice(+d.k,1)[0]);vBuild()}},sbclear(){SB.bank=SB.bank.concat(SB.put);SB.put=[];vBuild()},sbcheck(){sbCheck()},sbnext(){SB.i++;sbLoad();vBuild()},
  'dict-add'(d){const e=DQ.r[+d.i],l=$('#dl').value,err=addWord({...e,e:short(e.e),l});if(err)return toast(err);P.list=l;saveNow();keep(()=>dictShow());toast(`${e.h} added to ${lname(l)}`)},
  sug(d){const e=sugR[+d.i];if(!e)return;$('#a-h').value=e.h;$('#a-e').value=short(e.e);$('#a-p').value=e.pl||'';AD.g=e.g;AD.gh=e.h;$('#sug').innerHTML='';$('#a-e').focus()},
  edit(d){AD={edit:+d.i,imp:null,note:''};go('add')},'edit-cancel'(){AD={edit:null,imp:null,note:''};go('add')},
  del(d,b){const c=P.custom[+d.i];twice(b,'d'+d.i,'Delete?',()=>{P.custom.splice(+d.i,1);const id=idOf(c.h);buildWords();if(!BYID[id])delete P.cards[id];AD={edit:null,imp:null,note:'Deleted '+c.h+'.'};saveNow();keep(render)})},
  'imp-read'(){const t=$('#imp').value;if(!t.trim())return toast('Paste some words first');readList(t,false)},
  'imp-add'(){const l=$('#i-l').value;let n=0;document.querySelectorAll('.impc:checked').forEach(c=>{const it=AD.imp[+c.dataset.i];if(!addWord({...it,l:it.l||l}))n++});AD={edit:null,imp:null,note:plural(n,'word')+' added.'};P.list=l;saveNow();go('add')},
  theme(d){S.set.theme=d.t;save();applyTheme();keep(render)},accent(d){S.set.accent=d.a;save();applyTheme();keep(render)},opt(d){S.set[d.o]=!S.set[d.o];save();keep(render)},speed(d){S.set.rate=+d.r;save();keep(render)},
  'bk-copy'(){const t=$('#bk');t.value=JSON.stringify(S);t.select();let ok=false;try{ok=document.execCommand('copy')}catch(e){}if(navigator.clipboard)navigator.clipboard.writeText(t.value).then(()=>toast('Backup copied'),()=>toast(ok?'Backup copied':'Copy the selected text'));else toast(ok?'Backup copied':'Copy the selected text')},
  'bk-file'(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));a.download='language-practice-backup-'+todayStr()+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000)},
  'bk-restore'(d,b){let o;try{o=JSON.parse($('#bk').value);if(!o||typeof o.L!=='object'||!o.set||!o.cur)throw 0}catch(e){return toast('That is not a backup from this app')}
    twice(b,'rs','Replace everything here?',()=>{const z=defaults();S={...z,...o,set:{...z.set,...o.set},langs:Array.isArray(o.langs)?o.langs:[],profile:{name:String((o.profile||{}).name||'')}};Object.keys(S.L).forEach(k=>S.L[k]={...newLang(),...S.L[k]});saveNow();applyTheme();boot().then(()=>toast('Backup restored'))})},
  reset(d,b){twice(b,'reset','Erase progress? Your own words stay.',()=>{const c=P.custom;S.L[S.cur]={...newLang(),custom:c};saveNow();buildWords();go('home');toast('Progress cleared')})}
};
document.addEventListener('click',e=>{const t=e.target.closest('[data-act]');if(!t||t.disabled)return;if(t.classList.contains('scrim')&&e.target!==t)return;const f=A[t.dataset.act];if(f)f(t.dataset,t)});
document.addEventListener('input',e=>{if(e.target.id==='dq'){DQ.q=e.target.value;dictShow()}});
document.addEventListener('change',e=>{const s=e.target;if(!s.dataset||!s.dataset.list||s.value!==NEW)return;
  const i=document.createElement('input');i.maxLength=40;i.placeholder='Name of the new list';i.setAttribute('aria-label','Name of the new list');s.after(i);s.hidden=true;i.focus();
  let fin=false;const ok=()=>{if(fin)return;fin=true;const v=i.value.trim();i.remove();s.hidden=false;if(v){const ex=[...s.options].find(o=>o.text.toLowerCase()===v.toLowerCase());if(ex)s.value=ex.value;else{s.options[0].before(new Option(v,v));s.value=v}}else s.selectedIndex=0};
  i.addEventListener('blur',ok);i.addEventListener('keydown',k=>{if(k.key==='Enter'||k.key==='Escape'){k.preventDefault();if(k.key==='Escape')i.value='';ok();s.focus()}})});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#layer').innerHTML)return closeSheet();if(e.target.matches('input,textarea,select')||e.ctrlKey||e.metaKey||e.altKey||$('#layer').innerHTML)return;
  const go_=e.key===' '||e.key==='Enter',onBtn=e.target.closest&&e.target.closest('button');
  if(view==='study'&&ST&&ST.q.length){const c=ST.q[0];
    if(go_&&!onBtn){e.preventDefault();if(c.intro)introNext();else if(!ST.flip)A.flip()}else if(ST.flip&&(e.key==='ArrowLeft'||e.key==='1'))rate(false);else if(ST.flip&&(e.key==='ArrowRight'||e.key==='2'))rate(true);else if(e.key.toLowerCase()==='p'&&(ST.flip||c.intro||c.dir!=='recall'))speak(BYID[c.id].h)}
  else if(view==='qz'&&QZ&&QZ.qs[QZ.i]){const n=+e.key;if(QZ.ans===null&&n>=1&&n<=QZ.qs[QZ.i].opts.length)pickOpt(n-1);else if(go_&&QZ.ans!==null&&!onBtn){e.preventDefault();A.qnext()}}});
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)&&!window.SINGLE)navigator.serviceWorker.register('sw.js').catch(()=>{});
window.__fnv=fnv;
boot();
})();
