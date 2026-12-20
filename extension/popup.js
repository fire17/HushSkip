const api=globalThis.browser || chrome;
const $=id=>document.getElementById(id);
async function render(){
  const p=await api.storage.local.get(null), he=p.he??navigator.language.startsWith("he");
  const t=(en,iw)=>he?iw:en;
  document.documentElement.dir=he?"rtl":"ltr";
  $("language").textContent=he?"EN":"עב";
  $("language").onclick=()=>api.storage.local.set({he:!he});
  $("power").textContent=t("Enable in this browser","הפעלה בדפדפן הזה");
  $("quiet").textContent=t("Mute video ads","השתקת פרסומות");
  $("auto").textContent=t("Click Skip Ad","דילוג אוטומטי");
  for (const key of ["enabled","mute","skip"]){
    $(key).checked=p[key]!==false;
    $(key).onchange=()=>api.storage.local.set({[key]:$(key).checked});
  }
  const d=p.desktop||{};
  $("state").textContent= d.enabled===false?t("Paused from desktop","מושהה מתפריט המחשב"):p.enabled===false?t("Paused","מושהה"):d.skip===false||d.mute===false?t("Desktop limits active","הגדרות המחשב מגבילות פעולה"):t("Watching the focused player","פעיל בנגן שבמיקוד");
  $("totals").textContent=t((p.muted||0)+" muted   ·   "+(p.clicked||0)+" skip clicks","השתקות "+(p.muted||0)+"   ·   לחיצות דילוג "+(p.clicked||0));
  $("test").textContent=t("Run playback test","בדיקת נגן");
  $("bridge").textContent=p.linked?t("Desktop connected","מחובר לתפריט המחשב"):t("Standalone  ·  Retry desktop link","מצב עצמאי  ·  ניסיון חיבור למחשב");
  $("bridge").onclick=()=>{if(!p.linked)api.storage.local.remove("desktop");api.runtime.sendMessage({reconnect:true});};
}
$("test").onclick=()=>api.tabs.create({url:api.runtime.getURL("test.html")});
api.storage.onChanged.addListener(render);
api.runtime.sendMessage({reconnect:true}).catch(()=>{});
render();
