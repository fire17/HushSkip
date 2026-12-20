"""Build offline browser packages, userscript and static site from one detector."""
import json, pathlib,shutil,zipfile
root=pathlib.Path(__file__).resolve().parents[1]
src=root/'extension'
out=root/'dist'
out.mkdir(exist_ok=True)
icons={str(n):f'icon{n}.png' for n in (16,32,48,128)}
for target in ['Chromium','Firefox']:
    folder=out/target
    if folder.exists():shutil.rmtree(folder)
    folder.mkdir()
    for f in src.iterdir():
        if f.is_file() and f.name!='public.key':shutil.copy(f,folder/f.name)
    manifest=dict(manifest_version=3,name="HushSkip",version="1.0.0",description="Mute video ads in the focused player and click a visible Skip Ad button. All detection stays on this device.",icons=icons,action=dict(default_popup="popup.html",default_icon=icons),permissions=["storage","nativeMessaging"],host_permissions=["http://*/*","https://*/*"],content_scripts=[dict(matches=["http://*/*","https://*/*"],js=["engine.js","content.js"],all_frames=True,run_at="document_start")])
    if target=='Chromium':manifest.update(key=(src/'public.key').read_text().strip(),background=dict(service_worker="background.js"))
    else:manifest.update(browser_specific_settings=dict(gecko=dict(id="hushskip@fire17.github.io",strict_min_version="121.0",data_collection_permissions={"required":["none"]})),background=dict(scripts=["background.js"]))
    (folder/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    with zipfile.ZipFile(out/f'HushSkip-{target}.zip','w',zipfile.ZIP_DEFLATED) as z:
        for f in sorted(folder.iterdir()):z.write(f,f.name)
for f in ['engine.js','test.js','test.css','test.html','sample.webm']:
    if (src/f).is_file():shutil.copy(src/f,root/'docs'/f)
user="""// ==UserScript==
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
"""+(src/'engine.js').read_text()+"""
startHushSkip();
})();
"""
(out/'HushSkip.user.js').write_text(user)
(root/'docs'/'HushSkip.user.js').write_text(user)
for name in ['Chromium','Firefox']:
    shutil.copy(out/f'HushSkip-{name}.zip',root/'docs')
files=root/'bridge'/'files'
shutil.copytree(out/'Chromium',files/'Chromium',dirs_exist_ok=True)
shutil.copytree(out/'Firefox',files/'Firefox',dirs_exist_ok=True)
