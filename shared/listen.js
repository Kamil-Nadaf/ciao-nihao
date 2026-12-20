/* Listen mode, shared by the Chinese (HSK) and the other-language apps.
   Each word is read in its language, then its meaning in English. The recorded clips are joined into one MP3 track,
   so it keeps playing with the screen locked, the lock screen shows the current word, and earphone buttons skip words.
   Edit this file in shared/listen.js: Language_Practice/src/build.py inlines it there and copies it to HSK_Sprint/site/. */
(function(){
'use strict';
const $=(s,r)=>(r||document).querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const clock=s=>{s=Math.max(0,Math.round(s||0));return Math.floor(s/60)+':'+pad(s%60)};
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const FRAMED=(()=>{try{return window.top!==window}catch(e){return true}})();
/* how a meaning is read aloud; must match en_say() in shared/listen_text.py, which names the English clips */
const enSay=e=>String(e||'').replace(/\s*\(([^)]*)\)/g,', $1').replace(/\s*[/;]\s*/g,', ').replace(/(,\s*)+/g,', ').replace(/\s+/g,' ').replace(/^[ ,]+|[ ,]+$/g,'');

/* ---------- MP3: keep only the audio frames, and know how long they last ---------- */
const BR={1:[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320],2:[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160]};
const SR={3:[44100,48000,32000],2:[22050,24000,16000],0:[11025,12000,8000]};
function frames(buf){
  const u=new Uint8Array(buf);let i=0;
  if(u[0]===0x49&&u[1]===0x44&&u[2]===0x33)i=10+((u[6]&127)<<21|(u[7]&127)<<14|(u[8]&127)<<7|(u[9]&127));   /* ID3 tag */
  const out=[];let dur=0,first=null;
  while(i+4<=u.length){
    if(u[i]!==0xFF||(u[i+1]&0xE0)!==0xE0){i++;continue}
    const ver=(u[i+1]>>3)&3,lay=(u[i+1]>>1)&3,bi=u[i+2]>>4,si=(u[i+2]>>2)&3,pd=(u[i+2]>>1)&1;
    if(ver===1||lay!==1||bi===0||bi===15||si===3){i++;continue}
    const br=BR[ver===3?1:2][bi]*1000,sr=SR[ver][si],spf=ver===3?1152:576,len=Math.floor((ver===3?144:72)*br/sr)+pd;
    if(i+len>u.length)break;
    const f=u.subarray(i,i+len);i+=len;
    if(!out.length&&/Xing|Info|VBRI/.test(String.fromCharCode.apply(null,f.subarray(4,48))))continue;   /* a header frame that holds no sound */
    if(!first)first={h:f.subarray(0,4),sr,spf,len:len-pd};
    out.push(f);dur+=spf/sr}
  return out.length?{out,dur,first}:null}
/* a frame of the same format with no sound in it */
function quiet(fmt,sec){const f=new Uint8Array(fmt.len);f.set(fmt.h);f[2]&=~2;const n=Math.max(1,Math.round(sec*fmt.sr/fmt.spf));return{parts:Array(n).fill(f),dur:n*fmt.spf/fmt.sr}}
/* about a second of silence in the clips' own format, made at once, to unlock playback inside the tap on iPhone */
function unlockSrc(){const f=new Uint8Array(192);f.set([0xFF,0xF3,0x84,0xC4]);return URL.createObjectURL(new Blob(Array(40).fill(f),{type:'audio/mpeg'}))}

window.makeListen=function(app){
  const KEY='listen.'+app.key,LOG='listen.log';
  let O={set:'today',pick:'',order:'we',gap:'mid',twice:false,shuffle:false,loop:false,rate:1};
  try{O=Object.assign(O,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
  const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(O))}catch(e){}};
  const GAP={short:.7,mid:1.5,long:3};
  const cache=new Map();
  let el=null,T=null,busy=null,shown=false,host=null,lastSec=-1,logT=0,lastT=null;

  function audio(){if(el)return el;el=document.createElement('audio');el.preload='auto';el.setAttribute('playsinline','');el.hidden=true;document.body.appendChild(el);
    el.addEventListener('timeupdate',tick);el.addEventListener('play',state);el.addEventListener('pause',state);el.addEventListener('ended',state);
    el.addEventListener('ratechange',pos);el.addEventListener('loadedmetadata',pos);return el}
  const playing=()=>!!el&&!el.paused&&!el.ended;
  function load(kind,it){const k=kind+'|'+(kind==='w'?it.say:it.en);if(!cache.has(k))cache.set(k,(kind==='w'?app.word(it):app.meaning(it.en)).then(b=>b&&frames(b)).catch(()=>null));return cache.get(k)}
  function sets(){return app.sets().map(s=>({...s,items:null}))}
  function chosen(){const all=app.sets(),s=all.find(x=>x.k===O.set)||all[0];if(s.pick&&!s.pick.some(p=>p.k===O.pick))O.pick=(s.pick[0]||{}).k||'';
    const it=s.items(O.pick).map(x=>({...x,en:enSay(x.e)}));return{s,it}}
  const sig=()=>JSON.stringify([app.key,app.name(),O.set,O.pick,O.order,O.gap,O.twice,O.shuffle,chosen().it.map(x=>x.say)]);

  /* ---------- making the track ---------- */
  async function make(){
    const a=audio();if(!T||T.sig!==sig()){try{a.src=unlockSrc();a.loop=false;const p=a.play();if(p&&p.catch)p.catch(()=>{})}catch(e){}}
    else{a.play();return}
    const {s,it}=chosen(),items=O.shuffle?shuffle(it):it,sg=sig();if(!items.length){app.toast('No words here yet');return}
    if(app.quiet)app.quiet();
    busy={done:0,n:items.length};paint();
    const got=new Array(items.length);let next=0;
    await Promise.all(Array.from({length:6},async()=>{while(next<items.length){const i=next++;got[i]=await Promise.all([load('w',items[i]),load('e',items[i])]);busy.done++;paintBusy()}}));
    const fmt=(got.find(g=>g[0])||[])[0];
    if(!fmt){busy=null;a.pause();paint();app.toast('The recordings did not load. Check the connection and try again.');return}
    const F=fmt.first,G=GAP[O.gap],parts=[],segs=[];let t=0,skipped=[];
    const put=x=>{for(const f of x.out||x.parts)parts.push(f);t+=x.dur};
    const word=g=>{put(g[0])},mean=g=>{if(g[1])put(g[1])};
    put(quiet(F,.4));
    items.forEach((it,i)=>{const g=got[i];if(!g[0]){skipped.push(it.w);return}
      const start=t;
      if(O.order==='ew'&&g[1]){mean(g);put(quiet(F,Math.max(2,G*1.6)));word(g)}
      else{word(g);if(g[1]){put(quiet(F,G));mean(g)}}
      if(O.twice){put(quiet(F,G));word(g)}
      put(quiet(F,G*1.2+.4));segs.push({it,start})});
    if(!segs.length){busy=null;a.pause();paint();app.toast('None of these words has a recording yet');return}
    if(T&&T.url)URL.revokeObjectURL(T.url);
    T={sig:sg,url:URL.createObjectURL(new Blob(parts,{type:'audio/mpeg'})),segs,dur:t,title:s.t+(s.pick?': '+((s.pick.find(p=>p.k===O.pick)||{}).t||''):''),skipped,bytes:parts.reduce((n,f)=>n+f.length,0),missing:got.filter(g=>g[0]&&!g[1]).length};
    busy=null;a.src=T.url;a.loop=O.loop;a.playbackRate=O.rate;lastSec=-1;
    meta(0);paint();
    const p=a.play();if(p&&p.catch)p.catch(()=>{paint();app.toast('Tap play to start')})}

  /* ---------- playing ---------- */
  const cur=()=>{if(!T||!el)return -1;const c=el.currentTime;let lo=0,hi=T.segs.length-1,r=0;while(lo<=hi){const m=(lo+hi)>>1;if(T.segs[m].start<=c+.05){r=m;lo=m+1}else hi=m-1}return r};
  function jump(i){if(!T)return;i=Math.max(0,Math.min(T.segs.length-1,i));el.currentTime=T.segs[i].start;if(el.paused)el.play().catch(()=>{});tick()}
  function step(d){const i=cur();if(d<0&&el.currentTime-T.segs[i].start>1.5)return jump(i);jump(i+d)}
  function tick(){
    if(!T||!el)return;const i=cur();
    if(playing()){const now=performance.now();if(lastT!=null){const d=(now-lastT)/1000;if(d>0&&d<2){logT+=d;if(logT>5)flush()}}lastT=now}else lastT=null;
    if(i!==lastSec){lastSec=i;meta(i);if(shown)paintNow()}
    if(shown){const r=$('#ls-seek');if(r&&!r.matches(':active'))r.value=el.currentTime;const c=$('#ls-time');if(c)c.textContent=clock(el.currentTime)+' / '+clock(T.dur)}
    mini()}
  function flush(){try{const l=JSON.parse(localStorage.getItem(LOG)||'{}'),d=today();l[d]=(l[d]||0)+logT;Object.keys(l).sort().slice(0,-60).forEach(k=>delete l[k]);localStorage.setItem(LOG,JSON.stringify(l))}catch(e){}logT=0}
  const todayMin=()=>{try{return Math.round(((JSON.parse(localStorage.getItem(LOG)||'{}')[today()]||0)+logT)/60)}catch(e){return 0}};
  function state(){if(!playing())flush();lastT=null;if(shown)paintCtl();mini();if('mediaSession' in navigator)navigator.mediaSession.playbackState=playing()?'playing':'paused'}
  function pos(){if(!T||!('mediaSession' in navigator)||!navigator.mediaSession.setPositionState)return;try{navigator.mediaSession.setPositionState({duration:T.dur,playbackRate:el.playbackRate,position:Math.min(el.currentTime,T.dur)})}catch(e){}}
  function meta(i){if(!T||!('mediaSession' in navigator)||!window.MediaMetadata)return;const s=T.segs[i];
    try{navigator.mediaSession.metadata=new MediaMetadata({title:s?s.it.w+' · '+s.it.e:T.title,artist:app.brand+' · '+app.name(),album:T.title,artwork:[{src:new URL(app.icon,location.href).href,sizes:'512x512',type:'image/png'}]})}catch(e){}
    const ms=navigator.mediaSession,on=(a,f)=>{try{ms.setActionHandler(a,f)}catch(e){}};
    on('play',()=>el.play());on('pause',()=>el.pause());on('previoustrack',()=>step(-1));on('nexttrack',()=>step(1));
    on('seekto',d=>{el.currentTime=d.seekTime;tick()});pos()}

  /* ---------- screen ---------- */
  const seg=(k,opts)=>`<div class="seg" role="group">${opts.map(o=>`<button aria-pressed="${O[k]===o[0]}" data-la="o" data-k="${k}" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>`;
  const chip=(k,t)=>`<button class="chip" aria-pressed="${!!O[k]}" data-la="t" data-k="${k}">${t}</button>`;
  function render(into){host=into;shown=true;paint()}
  function paint(){if(!shown||!host||!host.isConnected)return;const all=app.sets(),{s,it}=chosen(),fresh=T&&T.sig===sig(),G=GAP[O.gap];
    const est=it.length*(O.order==='ew'?5.5:3.6)+it.length*(G*(O.twice?2.2:1.2)+(O.twice?1.1:0)),mins=Math.max(1,Math.round(est/60));
    host.innerHTML=`<div class="top"><button class="btn sm" data-la="back">← Back</button><div class="sp"></div><span class="small muted">${todayMin()?`Listened today: ${todayMin()} min`:''}</span></div>
    <h1>🎧 Listen</h1><p class="muted">Each ${esc(app.name())} word, then its meaning in English. It keeps playing with the screen locked, and your earphone buttons skip to the next or previous word.</p>
    <div id="ls-player">${T?playerHTML(fresh):''}</div>
    <section class="sec"><h2>What to listen to</h2><div class="paper">${all.map(x=>{const n=x.k===s.k?it.length:x.n;return `<button class="paper-row" data-la="set" data-k="${x.k}" aria-pressed="${x.k===s.k}" ${x.k===s.k?'style="border-color:var(--accent)"':''}><span class="t"><b>${esc(x.t)}</b><small>${esc(x.d||'')}${n!=null&&x.d?' · ':''}${n!=null?n+' word'+(n===1?'':'s'):''}</small></span>${x.k===s.k?'<span class="tag">Chosen</span>':''}</button>`}).join('')}</div>
     ${s.pick?`<div class="lsf"><label for="ls-pick" class="small muted">${esc(s.pickLabel||'Which one')}</label><select id="ls-pick">${s.pick.map(p=>`<option value="${esc(p.k)}" ${p.k===O.pick?'selected':''}>${esc(p.t)}</option>`).join('')}</select></div>`:''}</section>
    <section class="sec"><h2>How</h2>
     ${seg('order',[['we','Word, then meaning'],['ew','Meaning, then word']])}
     <p class="small muted">${O.order==='ew'?'You hear the English and have a moment to say the word before it comes.':'Repeat each word aloud in the pause.'}</p>
     <p class="small" style="margin-top:6px">Pauses</p>${seg('gap',[['short','Short'],['mid','Normal'],['long','Long']])}
     <div class="chips" style="margin-top:10px">${chip('twice','Say each word twice')}${chip('shuffle','Shuffle')}${chip('loop','Repeat the track')}</div>
     <p class="small" style="margin-top:6px">Speed</p>${seg('rate',[[.8,'Slow'],[1,'Normal'],[1.2,'Fast']])}</section>
    ${fresh?'':`<button class="btn primary block" data-la="make" ${it.length&&!busy?'':'disabled'}>${busy?'Making the track…':T?'Make a new track':'Make the track'}${it.length&&!busy?` (about ${mins} min)`:''}</button>`}
    <div id="ls-busy" aria-live="polite"></div>`;
    paintBusy();const p=$('#ls-pick',host);if(p)p.onchange=()=>{O.pick=p.value;keep();paint()};
    const r=$('#ls-seek',host);if(r)r.oninput=()=>{el.currentTime=+r.value;tick()};mini()}
  function playerHTML(fresh){const i=Math.max(0,cur()),s=T.segs[i];
    return `<section class="card lsplay">
      <div class="small muted">${esc(T.title)} · <span id="ls-n">${i+1} of ${T.segs.length}</span>${fresh?'':' · <b>settings changed</b>'}</div>
      <div id="ls-now">${nowHTML(s)}</div>
      <input type="range" id="ls-seek" min="0" max="${T.dur}" step="0.1" value="${el?el.currentTime:0}" aria-label="Position in the track">
      <div class="row" style="justify-content:space-between"><span class="small muted" id="ls-time">${clock(el&&el.currentTime)} / ${clock(T.dur)}</span><span class="small muted">${T.segs.length} words</span></div>
      <div class="lsctl" id="ls-ctl">${ctlHTML()}</div>
      ${T.skipped.length?`<p class="small muted">${T.skipped.length} word${T.skipped.length===1?' has':'s have'} no recording yet, so ${T.skipped.length===1?'it is':'they are'} left out: ${esc(T.skipped.slice(0,6).join(', '))}${T.skipped.length>6?'…':''}</p>`:''}
      ${T.missing?`<p class="small muted">${T.missing} of your own word${T.missing===1?'':'s'} ${T.missing===1?'is':'are'} read without the English.</p>`:''}
      <div class="row wrap">${FRAMED?'':`<a class="btn sm" href="${T.url}" download="${esc(fileName())}">Download MP3 (${(T.bytes/1048576).toFixed(1)} MB)</a>`}</div>
      <details><summary>Words in this track</summary><div class="lslist">${T.segs.map((x,j)=>`<button data-la="jump" data-i="${j}" ${j===i?'aria-current="true"':''}><b lang="${esc(app.lang())}">${esc(x.it.w)}</b> <span class="small muted">${esc(x.it.e)}</span></button>`).join('')}</div></details>
    </section>`}
  const nowHTML=s=>s?`<div class="lsw" lang="${esc(app.lang())}">${esc(s.it.w)}</div>${s.it.sub?`<div class="small muted">${esc(s.it.sub)}</div>`:''}<div class="lse">${esc(s.it.e)}</div>`:'';
  const ICON={prev:'<path d="M6 5v14M19 5 9 12l10 7z"/>',next:'<path d="M18 5v14M5 5l10 7-10 7z"/>',play:'<path d="M7 4.5v15L19.5 12z"/>',pause:'<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>'};
  const ic=k=>`<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
  const ctlHTML=()=>`<button class="btn" data-la="prev" aria-label="Previous word">${ic('prev')}</button><button class="btn primary lsbig" data-la="pp" aria-label="${playing()?'Pause':'Play'}">${ic(playing()?'pause':'play')}</button><button class="btn" data-la="next" aria-label="Next word">${ic('next')}</button>`;
  function paintNow(){if(!T)return;const i=cur(),n=$('#ls-now'),c=$('#ls-n');if(n)n.innerHTML=nowHTML(T.segs[i]);if(c)c.textContent=(i+1)+' of '+T.segs.length;
    document.querySelectorAll('.lslist button').forEach((b,j)=>b.toggleAttribute('aria-current',j===i))}
  function paintCtl(){const c=$('#ls-ctl');if(c)c.innerHTML=ctlHTML()}
  function paintBusy(){const b=$('#ls-busy');if(b)b.innerHTML=busy?`<div class="bar" style="margin-top:12px"><i class="k" style="width:${100*busy.done/busy.n}%"></i></div><p class="small muted" style="margin-top:6px">Loading recordings: ${busy.done} of ${busy.n}</p>`:''}
  const fileName=()=>(app.brand+' '+app.name()+' '+T.title+' '+today()).replace(/['’]/g,'').replace(/[^\p{L}\p{N} _-]+/gu,' ').replace(/\s+/g,' ').trim()+'.mp3';
  /* a small bar that keeps the track in reach on the other screens */
  function mini(){let m=$('#lsmini');const on=T&&!shown&&el&&(playing()||el.currentTime>0&&!el.ended);
    if(!on){if(m)m.hidden=true;return}
    if(!m){m=document.createElement('div');m.id='lsmini';document.body.appendChild(m)}
    const t=$('.tabs'),r=t&&innerWidth<900?t.getBoundingClientRect():null;m.style.bottom=(r?innerHeight-r.top+8:16)+'px';
    const s=T.segs[Math.max(0,cur())];m.hidden=false;
    m.innerHTML=`<button data-la="open" class="t"><span>🎧</span><b lang="${esc(app.lang())}">${esc(s?s.it.w:'')}</b><span class="small muted">${esc(s?s.it.e:'')}</span></button><button data-la="pp" aria-label="${playing()?'Pause':'Play'}">${ic(playing()?'pause':'play')}</button>`}

  document.addEventListener('click',e=>{const b=e.target.closest('[data-la]');if(!b||b.disabled)return;const d=b.dataset;
    if(d.la==='back'){app.back();return}
    if(d.la==='open'){app.open();return}
    if(d.la==='make')return make();
    if(d.la==='pp'){if(!T||!el)return;if(playing())el.pause();else{if(app.quiet)app.quiet();el.play().catch(()=>{})}return}
    if(d.la==='prev')return step(-1);if(d.la==='next')return step(1);if(d.la==='jump')return jump(+d.i);
    if(d.la==='set'){O.set=d.k;keep();return paint()}
    if(d.la==='o'){O[d.k]=d.k==='rate'?+d.v:d.v;if(d.k==='rate'&&el)el.playbackRate=O.rate;keep();return paint()}
    if(d.la==='t'){O[d.k]=!O[d.k];if(d.k==='loop'&&el)el.loop=O.loop;keep();return paint()}});
  addEventListener('resize',mini);
  addEventListener('pagehide',flush);
  return window.__listen={
    render,
    choose(s,p){O.set=s;if(p!=null)O.pick=p;keep()},
    info(){return T&&{dur:T.dur,segs:T.segs.map(x=>[x.start,x.it.w]),skipped:T.skipped}},
    shown(v){if(!v)shown=false;mini()},
    pause(){if(playing())el.pause()},
    reset(){if(el){el.pause();el.removeAttribute('src');el.load()}if(T&&T.url)URL.revokeObjectURL(T.url);T=null;cache.clear();mini()},
    css:`.lsplay{display:flex;flex-direction:column;gap:10px}
.lsf{display:flex;flex-direction:column;gap:5px;margin-top:10px}.lsf select{width:100%;max-width:100%;font-size:16px;padding:10px 12px;border-radius:10px}
.lsw{font-family:var(--hz);font-size:clamp(34px,10vw,52px);font-weight:600;line-height:1.15;overflow-wrap:anywhere}
.lse{font-size:20px;font-weight:600}
.lsctl{display:grid;grid-template-columns:1fr 1.4fr 1fr;gap:10px}.lsctl .btn{min-height:54px;display:grid;place-items:center}
.lsplay a.btn{color:inherit;text-decoration:none;display:inline-flex;align-items:center}
#ls-seek{width:100%;accent-color:var(--accent)}
.lslist{display:flex;flex-direction:column;max-height:320px;overflow:auto}
.lslist button{display:block;width:100%;text-align:left;border:0;border-top:1px solid var(--line);background:transparent;padding:8px 2px;min-height:44px}
.lslist button[aria-current]{background:var(--accent-soft)}
#lsmini{position:fixed;left:12px;right:12px;z-index:28;max-width:520px;margin:0 auto;display:flex;gap:8px;align-items:center;background:var(--surface);border:1px solid var(--accent);border-radius:14px;padding:6px;box-shadow:0 6px 24px rgba(0,0,0,.18)}
#lsmini .t{flex:1;min-width:0;display:flex;gap:8px;align-items:baseline;border:0;background:transparent;text-align:left;white-space:nowrap;overflow:hidden;min-height:44px;padding:0 6px}
#lsmini .t span:last-child{overflow:hidden;text-overflow:ellipsis}
#lsmini>button:last-child{width:48px;height:44px;border-radius:10px;border:0;background:var(--accent);color:#fff;display:grid;place-items:center}
@media (min-width:900px){#lsmini{left:auto;right:24px;width:420px}}`};
};
})();
