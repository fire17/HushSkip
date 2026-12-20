"""Exercise the real packaged macOS bridge in a disposable Chromium profile."""
import json
import os
import shutil
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

app = "io.github.fire17.hushskip"
origin = "chrome-extension://ncldmaegfeddfooaokngeemahhcbjfnn/"
root = Path(__file__).resolve().parents[1]
exe = root / "out/macos/HushSkip.app/Contents/Resources/nsh/assets/@app/bridge"
extension = root / "dist/Chromium"

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
    base = Path(tmp)
    hosts = base / "profile/NativeMessagingHosts"
    hosts.mkdir(parents=True)
    shutil.copy(exe, base / "bridge")
    manifest = {
        "name": app, "description": "HushSkip test", "path": str(base / "bridge"),
        "type": "stdio", "allowed_origins": [origin]
    }
    (hosts / f"{app}.json").write_text(json.dumps(manifest))
    ctx = p.chromium.launch_persistent_context(
        base / "profile", executable_path=os.getenv("CHROME_BIN"), headless=True,
        channel="chromium", args=[f"--disable-extensions-except={extension}", f"--load-extension={extension}"]
    )
    try:
        page = ctx.pages[0]
        page.set_default_timeout(12000)
        worker = (ctx.service_workers or [ctx.wait_for_event("serviceworker")])[0]
        page.goto("https://akeyo.io/HushSkip/test.html?installed&he")
        page.locator("#run").click()
        page.locator('#result[data-ok="true"]').wait_for()
        assert (base / "connected").exists()
        assert worker.evaluate('chrome.storage.local.get("linked")')["linked"]
        print("Public test passed with the extension and native host")
        for enabled in [False, True]:
            state = {"enabled": enabled, "mute": True, "skip": True}
            (base / "settings.json").write_text(json.dumps(state))
            for attempt in range(40):
                if worker.evaluate('chrome.storage.local.get("desktop")')["desktop"] == state:
                    break
                page.wait_for_timeout(100)
            else:
                raise AssertionError(f"Settings did not update to {state}")
        print("Pause and resume passed")
        with ctx.expect_page(timeout=8000) as info:
            (base / "test.request").write_text("test")
        test = info.value
        test.wait_for_load_state("load")
        test.bring_to_front()
        assert test.url == origin + "test.html"
        test.locator("#run").click()
        test.locator('#result[data-ok="true"]').wait_for(timeout=12000)
        print("Playback test from the desktop bridge passed")
    finally:
        ctx.close()
