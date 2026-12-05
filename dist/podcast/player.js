"use strict";
const $ = selector => document.querySelector(selector);
const audio = $("#audio");
const ENDPOINT = "https://itunes.apple.com/lookup?id=6819118467&entity=podcastEpisode&country=kr&limit=8";
const CATALOG_KEY = "groove.daily.catalog.v1";
const PROGRESS_KEY = "groove.daily.progress.v1";
const SPEED_KEY = "groove.daily.speed.v1";
const fmtDay = new Intl.DateTimeFormat("ko-KR", {timeZone:"Asia/Seoul", month:"long", day:"numeric", weekday:"short"});
const fmtFull = new Intl.DateTimeFormat("ko-KR", {timeZone:"Asia/Seoul", year:"numeric", month:"long", day:"numeric"});
let episodes = [], selected = null, showAll = false, interacted = false, loading = false, lastRefresh = 0;
let installEvent = null, installed = false, buffering = false, pendingSeek = 0, lastSave = 0;
let saved = readStorage(PROGRESS_KEY, {});
if (!saved || typeof saved !== "object" || Array.isArray(saved)) saved = {};

function readStorage(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function storeValue(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Playback also works without storage. */ }
}
function validHttps(value) {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}
function validEpisode(e) {
  return e && typeof e.id === "string" && typeof e.title === "string" && Number.isFinite(Date.parse(e.date)) &&
    e.seconds > 0 && validHttps(e.audio) && validHttps(e.url) && Array.isArray(e.stories);
}
function normalize(data) {
  const items = [];
  for (const row of data.results || []) {
    if (row.collectionId !== 6819118467 || row.kind !== "podcast-episode") continue;
    const stories = Array.from((row.description || "").matchAll(/(?:^|\n)\s*\d+[.)]\s*([^\n]+)\s*\n\s*(https:\/\/(?:www\.)?aib\.vote\/news\/[^\s<>]+)/g),
      match => ({title:match[1].trim(),url:match[2]})).slice(0,15);
    const e = {id:String(row.trackId), title:row.trackName, date:row.releaseDate, seconds:Math.round(row.trackTimeMillis/1000), audio:row.episodeUrl, url:row.trackViewUrl, stories};
    if (validEpisode(e) && !items.some(other => other.id === e.id)) items.push(e);
  }
  return items.sort((a,b) => Date.parse(b.date)-Date.parse(a.date));
}
function time(seconds) {
  const n = Math.max(0,Math.floor(Number(seconds) || 0));
  return Math.floor(n/60) + ":" + String(n%60).padStart(2,"0");
}
function getDuration() {
  return Number.isFinite(audio.duration) && audio.readyState >= 1 ? audio.duration : selected?.seconds || 0;
}
function position() { return pendingSeek || audio.currentTime || 0; }
function progressFor(id) {
  const value = Number(saved[id]?.at);
  return Number.isFinite(value) && value>0 ? value : 0;
}
function persist() {
  if (!selected || audio.ended || audio.error) return;
  const at = position();
  if (!Number.isFinite(at)) return;
  saved[selected.id] = {at:at < getDuration()-2 ? Math.floor(at) : 0,updated:Date.now()};
  saved = Object.fromEntries(Object.entries(saved).sort((a,b)=>b[1].updated-a[1].updated).slice(0,32));
  storeValue(PROGRESS_KEY,saved);
}
function announce(message) {
  $("#player-notice").textContent = message;
  $("#focus-notice").textContent = message;
}
function updateTimes() {
  const at = position(), total = getDuration();
  $("#seek").max = String(total || 1);
  $("#seek").value = String(Math.min(total,at));
  $("#seek").style.setProperty("--filled", (total ? Math.min(at/total,1)*100 : 0)+"%");
  $("#seek").setAttribute("aria-valuetext", time(at)+" / "+time(total));
  $("#elapsed").textContent = time(at); $("#duration").textContent = time(total);
  $("#focus-time").textContent = time(at)+" / "+time(total);
  if (navigator.mediaSession?.setPositionState && total && !audio.paused) {
    try { navigator.mediaSession.setPositionState({duration:total,playbackRate:audio.playbackRate,position:Math.max(0,Math.min(total,at))}); } catch {}
  }
}
function updatePlay() {
  const playing = !!selected && !audio.paused && !audio.ended;
  document.body.classList.toggle("playing",playing);
  const text = playing ? "일시정지" : (position()>2 ? "이어 듣기" : "재생");
  document.querySelectorAll("[data-play]").forEach(btn=>{btn.disabled=!selected;btn.setAttribute("aria-label", text);});
  document.querySelectorAll("[data-play-label]").forEach(label=>label.textContent=text);
  if ("mediaSession" in navigator) navigator.mediaSession.playbackState=playing ? "playing":"paused";
  if (buffering && playing) announce("음원을 불러오는 중…");
}
function renderStories() {
  const all = (selected?.stories || []).filter(s=>typeof s.title==="string" && validHttps(s.url));
  $("#stories").replaceChildren(...(showAll ? all : all.slice(0,3)).map(s=>{
    const li=document.createElement("li"), a=document.createElement("a");
    a.href=s.url;a.textContent=s.title;a.target="_blank";a.rel="noopener noreferrer";li.append(a);return li;
  }));
  if (!all.length) {const li=document.createElement("li");li.textContent="이 회차의 기사는 방송 원문에서 확인할 수 있습니다.";$("#stories").append(li);}
  $("#more-stories").hidden=all.length<=3;
  $("#more-stories").textContent=showAll ? "기사 접기" : "나머지 "+(all.length-3)+"개 기사 보기";
  $("#more-stories").setAttribute("aria-expanded",String(showAll));
  $("#source").href=selected.url;
}
function renderArchive() {
  $("#episodes").replaceChildren(...episodes.map(e=>{
    const btn=document.createElement("button"), date=document.createElement("span"), title=document.createElement("span"), duration=document.createElement("span");
    btn.type="button";btn.className="archive-item";btn.setAttribute("aria-pressed",String(e.id===selected?.id));
    date.className="archive-date";date.textContent=fmtDay.format(new Date(e.date));
    title.className="archive-title";title.textContent=e.title;
    duration.className="archive-duration";duration.textContent=Math.round(e.seconds/60)+"분";
    btn.append(date,title,duration);btn.addEventListener("click",()=>{
      interacted=true;if(selected?.id!==e.id)selectEpisode(e);$("#player").scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
      $("#player [data-play]").focus({preventScroll:true});
    });return btn;
  }));
}
function selectEpisode(e) {
  if (selected) persist();
  audio.pause();
  selected=e;showAll=false;buffering=false;
  const resume=progressFor(e.id);
  pendingSeek=resume < e.seconds-3 ? resume : 0;
  audio.src=e.audio;
  audio.playbackRate=Number($("#speed").value);
  $("#episode-title").textContent=e.title;$("#focus-title").textContent=e.title;
  $("#episode-meta").textContent=fmtFull.format(new Date(e.date))+" 발행";
  $("#focus-date").textContent=$("#episode-meta").textContent;
  $("#seek").disabled=false;$("#open-focus").disabled=false;
  if ("mediaSession" in navigator && "MediaMetadata" in window) navigator.mediaSession.metadata = new MediaMetadata({title:e.title,artist:"AIB상! · AIB Inc.",album:"Groove Daily",artwork:[{src:new URL("./icon-512.png",location.href).href,sizes:"512x512",type:"image/png"}]});
  announce(navigator.onLine?"":"오프라인입니다. 방송 재생에는 인터넷 연결이 필요합니다.");
  renderStories();renderArchive();updateTimes();updatePlay();
}
function applyCatalog(list) {
  episodes=list.filter(validEpisode).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  if(!episodes.length)return;
  if(!selected || (!interacted && audio.paused && selected.id!==episodes[0].id))selectEpisode(episodes[0]);
  else renderArchive();
}
async function refresh(force=false) {
  if(loading || (!force && Date.now()-lastRefresh<15*60*1000))return;
  if(!navigator.onLine){$("#sync").textContent="오프라인 · 저장한 회차 목록";return;}
  loading=true;$("#refresh").disabled=true;$("#sync").textContent="최신 회차 확인 중…";
  const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),8500);
  try {
    const r=await fetch(ENDPOINT,{signal:controller.signal,cache:"no-store",credentials:"omit"});
    if(!r.ok)throw Error("catalog");const list=normalize(await r.json());
    if(!list.length)throw Error("empty");
    lastRefresh=Date.now();storeValue(CATALOG_KEY,{when:lastRefresh,list});applyCatalog(list);
    $("#sync").textContent="최근 확인 "+new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",hour:"2-digit",minute:"2-digit"}).format(lastRefresh)+" · 한국시간";
  } catch {$("#sync").textContent="새 회차를 확인하지 못했습니다. 저장된 방송을 표시합니다.";}
  finally{clearTimeout(timer);loading=false;$("#refresh").disabled=false;}
}
async function start() {
  $("#seek").disabled=true;$("#open-focus").disabled=true;
  const rate=Number(readStorage(SPEED_KEY,1));if([1,1.2,1.5,2].includes(rate))$("#speed").value=String(rate);
  const cached=readStorage(CATALOG_KEY,null);
  if(Array.isArray(cached?.list))applyCatalog(cached.list);
  if(!episodes.length){
    try{const r=await fetch("./catalog.json");if(r.ok)applyCatalog(await r.json());}catch{}
  }
  await refresh(true);
  if(!selected)announce("방송 목록을 불러오지 못했습니다. 연결한 뒤 새로고침을 눌러주세요.");
}
async function play() {
  if(!selected)return;
  if(!navigator.onLine){announce("방송을 들으려면 인터넷에 연결해 주세요. 저장된 기사 제목은 아래에서 볼 수 있습니다.");return;}
  interacted=true;announce("");
  if(audio.error){const at=position();audio.load();pendingSeek=at;}
  try{await audio.play();}catch(err){if(err.name!=="AbortError")announce("음원을 재생할 수 없습니다. 연결을 확인하거나 방송 원문에서 재생해 주세요.");}
}
function toggle(){if(audio.paused || audio.ended)play();else audio.pause();}
function seekTo(value) {
  if(!selected)return;interacted=true;
  const next=Math.max(0,Math.min(getDuration(),value));pendingSeek=next;
  if(audio.readyState>=1){try{audio.currentTime=next;pendingSeek=0;}catch{}}
  updateTimes();persist();
}
audio.addEventListener("loadedmetadata",()=>{
  const at=pendingSeek;pendingSeek=0;if(at>0)audio.currentTime=Math.min(at,Math.max(0,audio.duration-1));
  audio.playbackRate=Number($("#speed").value);updateTimes();
});
audio.addEventListener("timeupdate",()=>{updateTimes();if(Date.now()-lastSave>5000){lastSave=Date.now();persist();}});
audio.addEventListener("waiting",()=>{buffering=true;updatePlay();});
audio.addEventListener("playing",()=>{buffering=false;announce("");updatePlay();});
audio.addEventListener("pause",()=>{buffering=false;persist();updatePlay();});
audio.addEventListener("ended",()=>{if(selected){delete saved[selected.id];storeValue(PROGRESS_KEY,saved);}pendingSeek=0;audio.currentTime=0;updatePlay();announce("이번 회차를 모두 들었습니다.");});
audio.addEventListener("error",()=>{buffering=false;updatePlay();announce("음원을 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 다시 재생해 주세요.");});
document.querySelectorAll("[data-play]").forEach(b=>b.addEventListener("click",toggle));
document.querySelectorAll("[data-seconds]").forEach(b=>b.addEventListener("click",()=>seekTo(position()+Number(b.dataset.seconds))));
$("#speed").addEventListener("change",()=>{audio.playbackRate=Number($("#speed").value);storeValue(SPEED_KEY,audio.playbackRate);updateTimes();});
$("#seek").addEventListener("input",event=>seekTo(Number(event.target.value)));
$("#more-stories").addEventListener("click",()=>{showAll=!showAll;renderStories();});
$("#refresh").addEventListener("click",()=>refresh(true));
$("#open-focus").addEventListener("click",()=>{$("#focus-dialog").showModal();$("#focus-dialog [data-play]").focus();});
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>b.closest("dialog").close()));
document.addEventListener("keydown",event=>{
  if(!selected || event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.target.closest("input,select,textarea,[contenteditable=true]") || $("#install-dialog").open)return;
  if(event.code==="Space" && !event.target.closest("a,button")){event.preventDefault();toggle();}
  if(event.key==="ArrowLeft" || event.key==="ArrowRight"){event.preventDefault();seekTo(position()+(event.key==="ArrowLeft"?-15:15));}
});
if("mediaSession" in navigator){
  const handlers={play,pause:()=>audio.pause(),seekbackward:d=>seekTo(position()-(d.seekOffset||15)),seekforward:d=>seekTo(position()+(d.seekOffset||15)),seekto:d=>seekTo(d.seekTime)};
  for(const [action,handler] of Object.entries(handlers)){try{navigator.mediaSession.setActionHandler(action,handler);}catch{}}
}
window.addEventListener("pagehide",persist);
window.addEventListener("online",()=>{announce("");refresh(true);});
window.addEventListener("offline",()=>{$("#sync").textContent="오프라인 · 저장한 회차 목록";});
document.addEventListener("visibilitychange",()=>{if(document.hidden)persist();else refresh();});
setInterval(()=>{if(!document.hidden)refresh();},15*60*1000);

function installInfo() {
  const isInstalled=installed || matchMedia("(display-mode: standalone)").matches || navigator.standalone===true;
  $("#native-install").hidden=isInstalled || !installEvent;
  const ios=/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1);
  $("#install-info").textContent=isInstalled?"이 기기에 Groove Daily가 설치되어 있습니다.":installEvent?"설치하면 홈 화면에서 Groove Daily를 바로 열 수 있습니다.":ios?"Safari에서 이 페이지를 열고 공유 메뉴의 ‘홈 화면에 추가’를 선택하세요.":/Android/.test(navigator.userAgent)?"Chrome에서 이 페이지를 열고 브라우저 메뉴의 ‘앱 설치’ 또는 ‘홈 화면에 추가’를 선택하세요.":"Chrome 또는 Edge에서 이 페이지를 열고 주소창의 설치 아이콘이나 브라우저 메뉴의 ‘앱으로 설치’를 선택하세요.";
  if(!isInstalled && !installEvent)$("#install-info").textContent+=" 내장 브라우저에서는 앱 주소를 복사해 기기의 기본 브라우저에서 열 수 있습니다.";
}
function openInstall() {installInfo();$("#copy-result").textContent="";$("#install-dialog").showModal();}
window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();installEvent=event;installInfo();});
window.addEventListener("appinstalled",()=>{installed=true;installEvent=null;installInfo();});
document.querySelectorAll(".install-trigger").forEach(b=>b.addEventListener("click",openInstall));
$("#native-install").addEventListener("click",async()=>{
  const evt=installEvent;if(!evt)return;
  try{await evt.prompt();const choice=await evt.userChoice;installEvent=null;if(choice.outcome==="accepted")$("#install-dialog").close();else installInfo();}
  catch{installEvent=null;installInfo();}
});
$("#copy-app-url").addEventListener("click",async()=>{
  const url=new URL("./index.html",location.href).href;
  try{await navigator.clipboard.writeText(url);$("#copy-result").textContent="앱 주소를 복사했습니다.";}catch{$("#copy-result").textContent=url;}
});
if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{});
const entryUrl = new URL(location.href);
if(entryUrl.searchParams.get("install")==="1"){
  entryUrl.searchParams.delete("install");
  history.replaceState(null,"",entryUrl);
  openInstall();
}
start();
