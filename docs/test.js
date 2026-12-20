"use strict";
const $=id=>document.getElementById(id), video=document.querySelector("video"),stage=$("stage"),skip=$("skip");
const params=new URLSearchParams(location.search),he=params.has("he"),extension=location.protocol.endsWith("-extension:"),external=!extension&&params.has("installed");
const t=(en,iw)=>he?iw:en;
document.documentElement.dir=he?"rtl":"ltr";
document.documentElement.lang=he?"he":"en";
$("lang").textContent=he?"EN":"עברית";
$("lang").href="?"+(external?"installed&":"")+(he?"":"he");
$("mode").hidden=extension;
$("mode").href="?"+(external?"":"installed&")+(he?"he":"");
$("mode").textContent=external?t("Switch to standalone demo","מעבר להדגמה עצמאית"):t("Check an installed extension or userscript","בדיקת תוסף או סקריפט מותקן");
$("title").textContent=extension||external?t("Extension check","בדיקת התוסף"):t("Playback demo","הדגמת ניגון");
$("intro").textContent=(external?t("Only your installed detector runs here. ","רק התוסף שהתקנתם יפעל כאן. "):extension?t("Using your browser settings. ","הבדיקה משתמשת בהגדרות התוסף. "):t("The demo runs a local copy of HushSkip. ","ההדגמה מריצה עותק מקומי של המנוע. "))+t("Keep this tab in focus for a silent clip with a simulated ad.","השאירו את הלשונית במיקוד בזמן הסרטון השקט עם הפרסומת המדומה.");
$("first").textContent=t("Muted before the simulated ad","השתקה לפני הפרסומת המדומה");
$("second").textContent=t("Clicked Skip Ad when it became available","לחיצה על דילוג ברגע שהכפתור זמין");
$("third").textContent=t("Restored the original sound setting","שחזור מצב השמע המקורי");
$("run").textContent=t("Run test","התחלת בדיקה");
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function mark(id,pass){$(id).className=pass?"pass":"fail";}
let clicks=0;
function endAd(){stage.removeAttribute("data-ad-state");stage.classList.remove("ad-showing");skip.hidden=skip.disabled=true;}
skip.onclick=e=>{if(!e.isTrusted)clicks++;endAd();};
video.onvolumechange=()=>{$("sound").textContent=video.muted?"MUTE":"♫";};
let engine;
async function init(){
 if(external)return;
 let settings={};
 if(extension){
  const api=globalThis.browser||chrome;
  const p=await api.storage.local.get(null);
  for(const k of ["enabled","mute","skip"])settings[k]=p[k]!==false&&p.desktop?.[k]!==false;
 }
 engine=startHushSkip({settings,scope:stage});
}
const ready=init();
$("run").onclick=async()=>{
 $("run").disabled=true;clicks=0;
 for(const li of document.querySelectorAll("li"))li.className="";
 $("result").textContent="";
 try{
  const playback=video.play();await ready;await playback;
  const original=video.muted;
  $("phase").textContent="VIDEO";
  await wait(700);stage.dataset.adState="starting";$("phase").textContent="AD CUE";
  await wait(380);
  const early=!original && video.muted;mark("first",early);
  stage.classList.add("ad-showing");delete stage.dataset.adState;
  $("phase").textContent="AD";skip.textContent=t("Skip Ad","דילוג על הפרסומת");skip.hidden=false;
  await wait(1300);const guarded=clicks===0&&video.muted;
  skip.disabled=false;await wait(500);
  const clicked=guarded&&clicks===1;
  mark("second",clicked);endAd();$("phase").textContent="VIDEO";
  await wait(400);const restored=guarded&&video.muted===original;mark("third",restored);
  const ok=early&&clicked&&restored;
  $("result").textContent=ok?t("3 of 3 passed. The clip is back to its original setting.","כל שלוש הבדיקות עברו. מצב השמע המקורי שוחזר."):t("Check focus, extension access and both switches, then retry.","בדקו שהלשונית במיקוד, שהתוסף מורשה לפעול ושהמתגים פעילים. נסו שוב.");
  $("result").dataset.ok=String(ok);
 }catch(e){$("result").textContent=t("The clip could not play in this browser.","הדפדפן לא הצליח לנגן את הסרטון.");console.error(e);}
 finally{video.pause();endAd();$("run").disabled=false;$("run").textContent=t("Run again","בדיקה חוזרת");}
};
