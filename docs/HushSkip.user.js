// ==UserScript==
// @name         HushSkip
// @namespace    https://github.com/fire17/HushSkip
// @version      1.0.0
// @description  Mute and skip video ads in the focused player on this device
// @match        https://*/*
// @match        http://*/*
// @grant        none
// @run-at       document-start
// ==/UserScript==
(() => {
// The same detector runs in content scripts, the userscript and the interactive test.
// It sees media elements and explicit player cues. It never sees network traffic.
function startHushSkip({ settings = {}, report = () => {}, focused = () => document.hasFocus(), scope = document } = {}) {
  const prefs = { enabled: true, mute: true, skip: true, ...settings };
  const player = [
    ".html5-video-player", "#movie_player", ".video-js", ".jwplayer", ".plyr", ".shaka-video-container",
    ".video-player", ".vjs-player", ".player-container", "[data-video-player]", "[data-player]",
    "[data-a-target='video-player']", "[data-testid='video-player']", "media-player", "video-player"
  ].join(",");
  const playing = ".ad-showing,.ad-interrupting,.vjs-ad-playing,.vjs-ad-loading,.jw-flag-ads,.is-ad-playing,.ad-playing,[data-ad-playing='true'],[data-ad-state='playing'],[data-ad-state='starting'],[data-ad-state='loading']";
  const badge = ".ytp-ad-preview-container,.ytp-ad-text.ytp-ad-preview-text,.ytp-ad-simple-ad-badge,.ytp-ad-duration-remaining,.ytp-ad-player-overlay-instream-info,.ytp-ad-timed-pie-countdown-container,.vjs-ad-label,.jw-flag-ads .jw-text-duration,.ima-ad-container .ima-countdown-div,[data-a-target='video-ad-label'],[data-a-target='video-ad-countdown'],[data-testid='ad-countdown'],[data-testid='ad-badge']";
  const known = ".ytp-ad-skip-button,.ytp-ad-skip-button-modern,.ytp-skip-ad-button,.ytp-ad-skip-button-slot button,.vjs-skip-button,.jw-skip,.ima-skip-button,.videoAdUiSkipButton,[data-testid='skip-ad'],[data-a-target='video-ad-skip-button']";
  const explicit = /^(?:skip (?:this )?(?:ad|ads|advert|advertisement|commercial)s?|דלג(?:ו|י)? (?:על )?(?:ה)?(?:פרסומ(?:ת|ות)|מודע(?:ה|ות))|דילוג על (?:ה)?(?:פרסומ(?:ת|ות)|מודע(?:ה|ות))|تخطي (?:ال)?إعلان(?:ات)?|saltar (?:el |los )?anuncios?|omitir (?:el |los )?anuncios?|passer (?:la |les |l['’])?(?:pub|annonce|publicité)s?|(?:werbung|anzeige) überspringen|pular anúncios?|salta annuncio|пропустить рекламу|広告をスキップ|광고 건너뛰기|跳过广告|略過廣告)$/iu;
  const short = /^(?:skip|דלג|דילוג|דלגו|تخطي|saltar|omitir|passer|überspringen|pular|salta|пропустить|スキップ|건너뛰기|跳过)$/iu;
  const tracked = new Map();
  const lastClicks = new WeakMap();
  const videos=new Set();
  const affected = new Set();
  const roots = new Set([scope]);
  const cleanups = [];
  let queued = false, stopped = false, hasMedia = false;
  const visible = el => {
    if (!el?.isConnected || el.closest("[hidden],[inert],[aria-hidden='true']")) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.right <= 0 || r.left >= innerWidth || r.top >= innerHeight) return false;
    const s = getComputedStyle(el);
    return s.visibility === "visible" && +s.opacity > 0 && (!el.checkVisibility || el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}));
  };
  function inspect(video) {
    let root = video.closest(player);
    if (!root) {
      // For an unfamiliar player only look in a small, single-video container.
      for (let p = video.parentElement, i=0; p && p !== document.body && i<4; p=p.parentElement,i++) {
        if (p.querySelectorAll("video").length !== 1 || p.matches("main,article,form,nav")) break;
        if (p.matches(playing) || p.querySelector(badge+","+known+",button,[role=button]")) {root=p;break;}
      }
    }
    if (!root || !visible(video) || video.ended) return null;
    const marked = root.matches(playing) || video.matches(playing) ||
       Array.from(root.querySelectorAll(badge)).some(visible);
    const controls = root.querySelectorAll(known+",button,[role=button]");
    let candidate = null, ad = marked;
    for (const el of controls) {
      if (el.closest("a,form,[contenteditable=true]") || !visible(el)) continue;
      const label = (el.getAttribute("aria-label") || el.innerText || el.title || "").replace(/[\u200e\u200f\u202a-\u202e]/g,"").replace(/\s+/g," ").trim();
      const recognized = el.matches(known);
      if (!recognized && !explicit.test(label) && !(marked && short.test(label))) continue;
      if (recognized && !marked && label && !explicit.test(label) && !short.test(label) && !/\d/.test(label)) continue;
      ad = true;
      if (el.matches(":disabled,[disabled],.jw-skip-disabled") || el.closest("[aria-disabled=true]") ||
          /\d|countdown|wait/i.test(label) || getComputedStyle(el).pointerEvents === "none") continue;
      if (label && !explicit.test(label) && !(short.test(label) && (marked || recognized))) continue;
      const r = el.getBoundingClientRect();
      const top = el.getRootNode().elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      if (top && (top === el || el.contains(top))) {candidate=el;break;}
    }
    return ad ? { root, candidate } : null;
  }
  function release(v, s) {
    if (s.owned && v.muted) {v.muted=false; report("restored");}
    s.owned=false;
  }
  function forget(v,s) {
    release(v,s);
    tracked.delete(v);
  }
  function scan() {
    queued = false;
    if (stopped) return;
    const allowed = prefs.enabled && !document.hidden && focused();
    const active = new Set();
    if (allowed) {
      hasMedia = false;
      for (const root of roots) if (root.host && !root.host.isConnected) roots.delete(root);
      affected.clear();
      for (const video of videos) {
          if(!video.isConnected){videos.delete(video);continue;}
          hasMedia = true;
          affected.add(video.closest(player) || video.parentElement);
          const match = inspect(video);
          if (!match) continue;
          affected.add(match.root);
          active.add(video);
          let s=tracked.get(video);
          if (!s) {
            s={owned:false, manual:false, last:null, attempts:0, at:0};
            tracked.set(video,s);
            report("ad");
          }
          if (s.owned && !video.muted) {s.manual=true;s.owned=false;}
          if (!prefs.mute) release(video,s);
          if (prefs.mute && !s.manual && !video.muted) {
            video.muted=true;s.owned=true;report("muted");
          }
          const button=match.candidate, now=performance.now();
          if (!button || !prefs.skip || (s.last===button && (s.attempts>=2 || now-s.at<1400))) continue;
          if (s.last!==button) s.attempts=0;
          s.attempts++; s.at=now; s.last=button;
          if (focused() && button.isConnected && match.root.contains(button) &&
              now-(lastClicks.get(match.root)??-Infinity)>800) {
            lastClicks.set(match.root,now);button.click();report("clicked");
          }
      }
    }
    for (const [v,s] of tracked) if (!active.has(v)) forget(v,s);
  }
  function queue() {
    if (!stopped && !queued) {queued=true;queueMicrotask(scan);}
  }
  function listen(target,type,fn) {
    target.addEventListener(type,fn,true);
    cleanups.push(()=>target.removeEventListener(type,fn,true));
  }
  function mediaEvent(event){
    if(event.target?.nodeName==="VIDEO") videos.add(event.target);
    scan();
  }
  function watch(node) {
    if (roots.has(node) && node !== scope) return;
    roots.add(node);
    observer.observe(node,{subtree:true,childList:true,attributes:true,attributeFilter:[
      "class","hidden","disabled","aria-disabled","aria-label","aria-hidden","data-ad-playing","data-ad-state","src"
    ]});
    for (const event of ["loadstart","play","playing","loadedmetadata","emptied","volumechange","ended","adstart","adplaying","ads-ad-started","ads-ad-ended","adend"]) listen(node,event,mediaEvent);
  }
  function discover(node) {
    if (node.shadowRoot) {watch(node.shadowRoot);discover(node.shadowRoot);}
    if(node.nodeName==="VIDEO") videos.add(node);
    for (const el of node.querySelectorAll?.("*") || []) {
      if(el.nodeName==="VIDEO") videos.add(el);
      if(el.shadowRoot && !roots.has(el.shadowRoot)) {watch(el.shadowRoot);discover(el.shadowRoot);}
    }
  }
  const observer = new MutationObserver(records=>{
    let dirty = false;
    for (const r of records) {
      for (const n of r.addedNodes) if (n.nodeType===1) {
        const count=videos.size;
        discover(n);
        if(videos.size!==count) dirty=true;
      }
      if (r.removedNodes.length && videos.size) {
        for(const v of videos) if(!v.isConnected) {videos.delete(v);dirty=true;}
      }
      if(!dirty && (hasMedia || tracked.size)) {
        for(const el of affected) if(el && (el.contains(r.target) || r.target.contains(el))) {dirty=true;break;}
        if(!dirty && r.target.closest?.(playing+","+player))dirty=true;
      }
    }
    if(dirty && (tracked.size || (!document.hidden && prefs.enabled))) queue();
  });
  watch(scope); discover(scope);
  for(const event of ["focus","blur","pageshow","resize"]) listen(window,event,queue);
  listen(document,"visibilitychange",scan);
  listen(window,"pagehide",()=>{for(const [v,s] of tracked) forget(v,s);});
  // CSS transitions and countdowns need a fallback even when no attribute changes.
  const timer=setInterval(()=>{if((hasMedia || tracked.size || roots.size>1) && !document.hidden) scan();},400);
  scan();
  return {update(next){Object.assign(prefs,next);scan();},scan,stop(){
    stopped=true;observer.disconnect();clearInterval(timer);cleanups.forEach(f=>f());
    for(const [v,s] of tracked) forget(v,s);
  }};
}

startHushSkip();
})();
