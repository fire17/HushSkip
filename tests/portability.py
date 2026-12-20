"""Smoke-test the shipped userscript against a local ad break in Firefox and WebKit."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
docs = root / "docs"


class Files(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), partial(Files, directory=str(docs))) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/test.html?installed&he"
    try:
        with sync_playwright() as p:
            for engine in [p.firefox, p.webkit]:
                browser = engine.launch(headless=True)
                try:
                    page = browser.new_page(viewport={"width": 390, "height": 844})
                    page.add_init_script(path=docs / "HushSkip.user.js")
                    page.goto(url)
                    page.bring_to_front()
                    page.click("#run")
                    page.wait_for_function('!document.querySelector("#run").disabled', timeout=12000)
                    assert page.locator("#result").get_attribute("data-ok") == "true"
                    assert page.locator("li.pass").count() == 3
                    print(engine.name, browser.version, "3 checks passed")
                finally:
                    browser.close()
    finally:
        server.shutdown()
