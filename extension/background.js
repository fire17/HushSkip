"use strict";
const api=globalThis.browser || chrome;
let port, retryAfter=0, writes=Promise.resolve();
function connect(force=false) {
  if(port || (!force && Date.now()<retryAfter))return;
  retryAfter=Date.now()+30000;
  try {
    const host=api.runtime.connectNative("io.github.fire17.hushskip");
    port=host;
    host.onMessage.addListener(cfg=>{
      if(cfg.test){
        api.tabs.create({url:api.runtime.getURL("test.html")}).then(tab=>api.windows.update(tab.windowId,{focused:true})).catch(()=>{});
        return;
      }
      if(typeof cfg.enabled==="boolean") api.storage.local.set({linked:true,desktop:cfg});
    });
    host.onDisconnect.addListener(()=>{
      void api.runtime.lastError;port=null;
      api.storage.local.set({linked:false});
    });
  } catch {port=null;api.storage.local.set({linked:false});}
}
api.runtime.onMessage.addListener((msg,sender,reply)=>{
  connect(msg.reconnect===true);
  if(msg.askFocus && sender.tab) {
    api.tabs.sendMessage(sender.tab.id,{queryFocus:true},{frameId:0}).then(reply,()=>reply(false));
    return true;
  }
  if(typeof msg.active==="boolean" && sender.frameId===0 && sender.tab)
    api.tabs.sendMessage(sender.tab.id,{frameActive:msg.active}).catch(()=>{});
  if(["muted","clicked"].includes(msg.event)) {
    const key=msg.event;
    writes=writes.then(async()=>{
      const data=await api.storage.local.get(key);
      await api.storage.local.set({[key]:(data[key]||0)+1});
    }).catch(()=>{});
  }
  reply(true);
});
api.runtime.onStartup.addListener(()=>connect(true));
api.runtime.onInstalled.addListener(()=>connect(true));
connect();
