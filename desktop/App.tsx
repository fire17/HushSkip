import { mount, signal, effect, Text, View, Image, openUrl } from "nsh";
import { Application, currentWindow, Tray, Window, revealPath } from "nsh/desktop";
import process from "process";
import { exists, readFile, writeFile, rename, mkdir } from "fs/promises";
import logo from "./icon.svg";
import tray from "./tray.svg";

const site="https://akeyo.io/HushSkip/";
const lime="#ccfc83", ink="#10201e", chalk="#f6f8ee", sub="#b0c5bc", block="#1c312e";
const dir=process.dataDir||"";
const bridge="asset:/@app/bridge"+(process.platform==="windows"?".exe":"");
const config=dir+"/settings.json";
type Flag="enabled"|"mute"|"skip"|"he";
function Panel(){
  const win=currentWindow();
  const flags=signal({enabled:true,mute:true,skip:true,he:false});
  const linked=signal(false),login=signal(false),note=signal(""),installed=signal(false);
  const t=(en:string,he:string)=>flags().he?he:en;
  const row=()=>({flexDirection:flags().he?"row-reverse" as const:"row" as const,alignItems:"center" as const,gap:12});
  const align=()=>flags().he?"right" as const:"left" as const;
  const show=()=>{win.show();win.focus();};
  const web=(path:string)=>{openUrl(site+path).catch(()=>note.set(site));};
  let pending=Promise.resolve();
  function toggle(key:Flag) {
    const data={...flags(),[key]:!flags()[key]};
    flags.set(data);if(!dir)return;
    pending=pending.then(async()=>{
      await mkdir(dir,{recursive:true});
      await writeFile(config+".tmp",JSON.stringify(data));
      await rename(config+".tmp",config);
    }).catch(e=>{note.set(t("Settings could not be saved","שמירת ההגדרות נכשלה"));console.log(String(e));});
  }
  async function check() {
    try {linked.set(Date.now()-Number(await readFile(dir+"/connected","utf8")) < 7500);}
    catch {linked.set(false);}
  }
  async function setup(mode:"install"|"remove"="install",browser="Chromium") {
    note.set(t("Preparing browser files…","מכין את הקבצים לדפדפן…"));
    try {
      const result=await process.run(bridge,[mode,dir]);
      if(result.code!==0)throw Error(result.stderr || "Setup error "+result.code);
      installed.set(mode==="install");
      if(mode==="install"){
        note.set(browser==="Chromium"?t("In Extensions, turn on Developer mode, then choose Load unpacked and select the highlighted folder.","בתפריט התוספים הפעלו מצב מפתח, בחרו בטעינת תוסף לא ארוז וסמנו את התיקייה שנפתחה."):t("Open about:debugging and load the Firefox manifest as a temporary add-on.","פתחו about:debugging וטענו את הקובץ כתוסף זמני."));
        await revealPath(dir+"/"+browser+(browser==="Firefox"?"/manifest.json":""));
      } else {linked.set(false);note.set(t("Desktop link removed. Browser settings still apply.","החיבור הוסר. התוסף ימשיך עם ההגדרות שלו."));}
    } catch(e){note.set(t("Setup failed. Get the browser download below.","החיבור נכשל. אפשר להוריד את התוסף באתר."));console.log("Setup failed: "+String(e));}
  }
  async function test(){
    if(!linked()){web("test.html");return;}
    try{await writeFile(dir+"/test.request",String(Date.now()));note.set(t("Opening the test in a connected browser…","הבדיקה נפתחת בדפדפן המחובר…"));}
    catch{web("test.html");}
  }
  async function startLogin(){
    try{await Application.setLaunchAtLogin(!login());login.set(await Application.launchAtLogin());}
    catch{note.set(t("Check your system login items.","בדקו את פריטי ההתחברות במערכת."));}
  }
  async function load(){
    if(!dir)return;
    try{
      if(await exists(config))flags.set({...flags(),...JSON.parse(await readFile(config,"utf8"))});
      installed.set((await exists(dir+"/Chromium/manifest.json"))&&!(await exists(dir+"/disconnected")));
      await check();login.set(await Application.launchAtLogin());
    }catch(e){console.log(String(e));}
  }
  void load();
  const interval=setInterval(check,2000);
  win.on("closePress",()=>win.hide());
  Application.on("quit",()=>{clearInterval(interval);});
  Application.on("reopen",show);
  const status=()=>!linked()?t("Set up a browser","חיבור דפדפן"):!flags().enabled?t("Protection paused","ההגנה מושהית"):t("Browser connected","הדפדפן מחובר");
  effect(()=>Tray.set({
    icon:tray,tooltip:"HushSkip · "+status(),onClick:show,menu:[
      {label:"HushSkip   ·   "+status(),onSelect:show},
      {type:"separator"},
      {label:t("Enable protection","הפעלת הגנה"),checked:flags().enabled,onSelect:()=>toggle("enabled")},
      {label:t("Mute ads","השתקת פרסומות"),checked:flags().mute,onSelect:()=>toggle("mute")},
      {label:t("Auto skip","דילוג אוטומטי"),checked:flags().skip,onSelect:()=>toggle("skip")},
      {label:t("Run playback test","בדיקת נגן"),onSelect:test},
      {type:"separator"},
      {label:t("Start at login","הפעלה בכניסה למחשב"),checked:login(),onSelect:startLogin},
      {label:t("Connect Firefox","חיבור פיירפוקס"),onSelect:()=>setup("install","Firefox")},
      installed()&&{label:t("Remove desktop link","הסרת החיבור לתפריט"),onSelect:()=>setup("remove")},
      {role:"quit"}
    ]
  }));
  function switchRow(key:Flag,en:string,he:string,info:string,iw:string){
    return <View role="button" accessibilityLabel={en} onPress={()=>toggle(key)} style={{...row(),height:63}}>
      <View style={{flex:1,gap:3}}>
        <Text style={{fontSize:15,fontWeight:"600",color:chalk,textAlign:align()}}>{t(en,he)}</Text>
        <Text style={{fontSize:12,color:sub,textAlign:align()}}>{t(info,iw)}</Text>
      </View>
      <View style={{width:41,height:24,padding:3,borderRadius:14,backgroundColor:flags()[key]?lime:"#49625a",alignItems:flags()[key]?"flex-end":"flex-start"}}>
        <View style={{width:18,height:18,borderRadius:10,backgroundColor:flags()[key]?ink:chalk}}/>
      </View>
    </View>
  }
  return <View style={{flex:1,backgroundColor:ink,padding:23,gap:16}}>
    <View style={{...row(),height:40}}>
      <Image src={logo} style={{width:36,height:36}}/>
      <Text style={{flex:1,textAlign:align(),color:chalk,fontWeight:"700",fontSize:23}}>HushSkip</Text>
      <View role="button" accessibilityLabel="Language" onPress={()=>toggle("he")} style={{padding:9,borderRadius:10,backgroundColor:block}}>
        <Text style={{color:sub,fontWeight:"600",fontSize:13}}>{t("עברית","EN")}</Text>
      </View>
    </View>
    <View style={{backgroundColor:block,borderRadius:18,padding:17,gap:9}}>
      <View style={{...row(),gap:8}}>
        <View style={{width:9,height:9,borderRadius:6,backgroundColor:linked()&&flags().enabled?lime:"#ffbd82"}}/>
        <Text style={{fontSize:19,fontWeight:"600",color:chalk}}>{status()}</Text>
      </View>
      <Text style={{fontSize:13,color:sub,textAlign:align(),lineHeight:18}}>{note()||(linked()?t("Controls apply to linked browsers. A browser can also pause locally.","ההגדרות חלות על דפדפנים מחוברים. אפשר להשהות גם מתוך התוסף."):t("Load the extension once in each browser. It works even when this window is closed.","טוענים את התוסף פעם אחת בכל דפדפן. הוא יפעל גם כשהחלון הזה סגור."))}</Text>
    </View>
    <View>
      {switchRow("enabled","Enable protection","הפעלת הגנה","Only in the focused tab","רק בלשונית שבמיקוד")}
      {switchRow("mute","Mute ads","השתקת פרסומות","Keep the original sound settings","שמירה על מצב השמע המקורי")}
      {switchRow("skip","Auto skip","דילוג אוטומטי","When the player offers a skip button","ברגע שכפתור הדילוג זמין")}
    </View>
    <View style={{...row(),gap:9}}>
      <View role="button" accessibilityLabel="Connect browser" onPress={()=>setup()} style={{flex:1,height:46,borderRadius:12,alignItems:"center",justifyContent:"center",backgroundColor:linked()?block:lime}}>
        <Text style={{fontSize:14,fontWeight:"600",color:linked()?chalk:ink}}>{t("Connect browser","חיבור דפדפן")}</Text>
      </View>
      <View role="button" accessibilityLabel="Playback test" onPress={test} style={{flex:1,height:46,borderRadius:12,alignItems:"center",justifyContent:"center",backgroundColor:linked()?lime:block}}>
        <Text style={{fontSize:14,fontWeight:"600",color:linked()?ink:chalk}}>{linked()?t("Test extension","בדיקת התוסף"):t("Try demo","הדגמה")}</Text>
      </View>
    </View>
    <View style={{...row(),justifyContent:"space-between",paddingVertical:3}}>
      <View onPress={()=>web("#install")} role="button"><Text style={{color:lime,fontSize:13}}>{t("Installation guide","מדריך התקנה")}</Text></View>
      <View onPress={startLogin} role="button"><Text style={{color:sub,fontSize:13}}>{(login()?"✓  ":"○  ")+t("Start at login","פתיחה בכניסה למחשב")}</Text></View>
    </View>
  </View>
}
mount(()=> <Window id="main" title="HushSkip" defaultSize={{width:404,height:545}} resizable={false} closeOnPress={false} defaultPosition="center"><Panel/></Window>);
