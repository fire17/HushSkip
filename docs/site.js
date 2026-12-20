const $=id=>document.getElementById(id);
const he=new URLSearchParams(location.search).has("he")||(!location.search&&navigator.language.startsWith("he"));
const t=(en,iw)=>he?iw:en;
if(he){
 document.documentElement.lang="he";document.documentElement.dir="rtl";
 document.querySelectorAll("[data-he]").forEach(el=>el.textContent=el.dataset.he);
 document.querySelectorAll(".playtest").forEach(el=>el.href="test.html?he");
 $("check").href="test.html?installed&he";$("lang").textContent="EN";
}
$("lang").onclick=()=>{location.href=(he?"?en":"?he")+location.hash;};
const wave=document.querySelector(".wave");
for(let i=0;i<60;i++){
 const el=document.createElement("span");el.style.height=(3+Math.round(20*Math.pow(Math.cos(i*.135),2)*(.45+.55*Math.abs(Math.sin(i*2.2)))))+"px";wave.append(el);
}
const ua=navigator.userAgent;
function choose(id){
 for (const b of $("tabs").children){b.classList.toggle("active",id===b.dataset.id);b.setAttribute("aria-pressed",String(id===b.dataset.id));}
 const script=["android","safari"].includes(id),ff=id==="firefox";
 $("browser").textContent={chrome:"Chrome · Arc",edge:"Edge · Brave",firefox:"Firefox",safari:"Safari · iPhone · iPad",android:"Android"}[id];
 $("download").href=script?"HushSkip.user.js":ff?"HushSkip-Firefox.zip":"HushSkip-Chromium.zip";
 $("download").textContent=script?t("Get userscript ↓","הורדת סקריפט ↓"):t("Download ZIP ↓","הורדת ZIP ↓");
 $("size").textContent=script?t("Requires a userscript manager","נדרש מנהל סקריפטים"):ff?t("Temporary add-on for desktop","תוסף זמני למחשב"):t("Unpacked extension · desktop","תוסף לא ארוז למחשב");
 const steps=ff?[
 t("Download the Firefox ZIP.","הורידו את קובץ ה־ZIP של Firefox."),
 t("Open about:debugging → This Firefox → Load Temporary Add-on. Select the ZIP.","פתחו about:debugging ובחרו ב־This Firefox וב־Load Temporary Add-on. בחרו בקובץ שהורדתם."),
 t("Allow access to the sites you watch. Repeat after restarting Firefox.","אפשרו גישה לאתרי הווידאו שלכם. יש לטעון שוב לאחר הפעלה מחדש של הדפדפן.")
 ]:script?[
 id==="safari"?t('Install <a href="https://github.com/quoid/userscripts">Userscripts for Safari</a> and enable the extension.','התקינו את <a href="https://github.com/quoid/userscripts">Userscripts עבור Safari</a> והפעילו אותו.'):t('Use a browser with a userscript manager, such as Firefox with <a href="https://www.tampermonkey.net/">Tampermonkey</a>.','השתמשו בדפדפן עם מנהל סקריפטים, למשל Firefox עם <a href="https://www.tampermonkey.net/">Tampermonkey</a>.'),
 t("Open the userscript link. Use the manager to install the script and allow site access.","פתחו את קישור הסקריפט, התקינו אותו במנהל ואפשרו גישה לאתר הרצוי."),
 t("Reload the video page. This experimental option works inside compatible browsers only, without desktop controls.","טענו מחדש את דף הווידאו. זו אפשרות ניסיונית לדפדפנים תואמים בלבד, ללא חיבור לתפריט המחשב.")
 ]:[
 t("Extract the ZIP to a folder you’ll keep. If you used Connect browser, use the folder it highlighted.","חלצו את הקובץ לתיקייה קבועה. אם לחצתם על חיבור דפדפן באפליקציה, השתמשו בתיקייה שסומנה."),
 t("Open "+(id==="edge"?"edge://extensions or brave://extensions":"chrome://extensions or arc://extensions")+" and enable Developer mode.",'פתחו <bdi>'+(id==="edge"?"edge://extensions או brave://extensions":"chrome://extensions או arc://extensions")+"</bdi> והפעילו מצב מפתח."),
 t("Choose Load unpacked, select the folder containing manifest.json and refresh your video tab.","בחרו ב־Load unpacked, סמנו את התיקייה עם הקובץ manifest.json ורעננו את לשונית הווידאו.")
 ];
 $("steps").innerHTML=steps.map(s=>"<li><div>"+s+"</div></li>").join("");
}
for(const b of $("tabs").children)b.onclick=()=>choose(b.dataset.id);
choose(/Android/.test(ua)?"android":/iPhone|iPad|iPod/.test(ua)?"safari":/Firefox/.test(ua)?"firefox":/Edg\//.test(ua)?"edge":/Safari/.test(ua)&&!/Chrome/.test(ua)?"safari":"chrome");
