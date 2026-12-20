(() => {
  "use strict";
  const api=globalThis.browser || chrome;
  let driver, frameActive=false, pref={};
  const send=msg=>{try{return api.runtime.sendMessage(msg).catch(()=>{});}catch{driver?.stop();return Promise.resolve();}};
  const focused=()=>window===top ? document.hasFocus() : frameActive || document.hasFocus();
  function apply() {
    const master=pref.desktop || {};
    const options={
      enabled: pref.enabled!==false && master.enabled!==false,
      mute: pref.mute!==false && master.mute!==false,
      skip: pref.skip!==false && master.skip!==false
    };
    if(driver) driver.update(options);
    else driver=startHushSkip({focused,settings:options,report:event=>send({event})});
  }
  api.storage.onChanged.addListener((changes,area)=>{
    if(area!=="local")return;
    let changed=false;
    for(const key of ["enabled","mute","skip","desktop"]) if(key in changes){pref[key]=changes[key].newValue;changed=true;}
    if(changed) apply();
  });
  api.storage.local.get(["enabled","mute","skip","desktop"]).then(data=>{pref={...data,...pref};apply();});
  if(window===top){
    const notify=()=>send({active:document.hasFocus()&&!document.hidden});
    for(const name of ["focus","blur","pageshow"]) window.addEventListener(name,notify);
    document.addEventListener("visibilitychange",notify);
    api.runtime.onMessage.addListener((msg,_,respond)=>{
      if(msg.queryFocus)respond(document.hasFocus()&&!document.hidden);
    });
    notify();
  } else {
    const change=value=>{frameActive=value===true;driver?.scan();};
    api.runtime.onMessage.addListener(msg=>{if("frameActive" in msg)change(msg.frameActive);});
    send({askFocus:true}).then(change);
  }
})();
