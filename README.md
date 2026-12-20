# HushSkip

Mute ads in the video you’re watching. Click a visible Skip Ad button when it becomes available. Restore the player’s original mute setting.

**[Downloads and setup](https://akeyo.io/HushSkip/) · [עברית](https://akeyo.io/HushSkip/?he) · [Playback demo](https://akeyo.io/HushSkip/test.html) · [Test an installed extension](https://akeyo.io/HushSkip/test.html?installed)**

HushSkip consists of a local WebExtension and an optional menu bar app built with [Native Shell](https://nsh.dev/). The extension also works without the app. Detection runs in the browser, with no AI, account, screen capture, remote service or history upload.

## Install

| Platform | How to run |
| --- | --- |
| Chrome, Arc, Brave, Edge on desktop | [Download Chromium ZIP](https://akeyo.io/HushSkip/HushSkip-Chromium.zip). Extract it somewhere permanent. Open the browser’s extensions page, enable Developer mode and choose **Load unpacked**. Select the folder containing manifest.json. |
| Firefox desktop | [Firefox ZIP](https://akeyo.io/HushSkip/HushSkip-Firefox.zip). Open `about:debugging`, choose **This Firefox → Load Temporary Add-on** and select the ZIP. Allow site access. This unsigned build needs reloading on restart. |
| Safari for Mac, iPhone and iPad | Experimental. Install [Userscripts](https://github.com/quoid/userscripts), enable it for the desired sites and install the [userscript](https://akeyo.io/HushSkip/HushSkip.user.js). |
| Compatible Android browsers | Experimental. Use a userscript manager in a supported browser and load the same script. |
| macOS 14+ | [Universal ZIP](https://github.com/fire17/HushSkip/releases/latest/download/HushSkip-macOS.zip). Extract and move HushSkip to Applications. Ad hoc signed, without Apple notarization. |
| Windows 10+ x64 | [Portable ZIP](https://github.com/fire17/HushSkip/releases/latest/download/HushSkip-Windows-x64.zip). Extract the whole folder and run HushSkip.exe. |
| Linux x64 with GTK 4.14+ | [TAR.GZ](https://github.com/fire17/HushSkip/releases/latest/download/HushSkip-Linux-x64.tar.gz). Extract and run ./HushSkip/HushSkip. A system tray or AppIndicator is needed for the icon. |

Refresh any video tabs opened before installation. Open the extension icon for toggles and a silent playback test. To check real content script access, use the [installed extension check](https://akeyo.io/HushSkip/test.html?installed) with the tab focused.

## Desktop controls

1. Launch the desktop app. Choose **Connect browser**. This registers a per-user native messaging host and reveals the bundled Chromium extension. For Firefox, right-click the tray icon and choose **Connect Firefox**.
2. Load this folder as described above. If you already loaded the extension from a download, reopen its popup to reconnect. A connected browser sends no URLs, titles, audio, frame data or page text to the desktop app.
3. Click the tray icon to show the panel. Right-click for the quick menu, playback test and optional launch at login. The three desktop switches limit all linked browsers. The popup controls each browser independently. Closing the window leaves the menu running. The extension and its last settings keep working after quitting.

For removal, choose **Remove desktop link** from the tray menu, remove the extension and quit the app. Delete the app and its own data directory if desired. It is named `io.github.fire17.hushskip` under Application Support, %APPDATA% or XDG_DATA_HOME. The bridge has no listening socket. Browsers start it through native messaging and close it with the connection.

## What the detector sees

A content script watches accessible HTML video players in the focused tab. It looks for explicit player state changes, ad badges and multilingual skip controls, including Hebrew. A controlled embed can receive focus state from the tab. The userscript runs independently and has more limited frame visibility.

- An early player cue allows pre-muting. The first audible instant can precede detection on other players. Unmarked or stitched-in sponsorships and blocked frames may go undetected.
- Hidden, covered, disabled and unrelated buttons are left alone. The detector does not seek to the end, follow ad links, click Skip Intro, change system volume or simulate a trusted user gesture. A site may reject a programmatic click.
- Focus loss, ad completion, player removal or pausing protection releases a mute applied by HushSkip. Players already muted stay muted. Manual unmute takes precedence for the rest of that break.
- Website access lets the extension see the player and its controls. Restrict access in the browser if desired. The extension stores switches and local counts of mute actions and skip clicks. A click count does not prove the site ended the ad.
- Native streaming apps and closed player surfaces are outside the detector. The mobile userscript offers browser detection only. Run one detector per browser to avoid duplicate actions.

## Build and test

Use Python 3, Go, [NSH 0.10.1](https://github.com/longbridge/nsh/releases/tag/v0.10.1) with the target runtime and Playwright for Python. From the repository root run the following commands.

```sh
python3 scripts/build.py
(cd desktop && nsh check && nsh test)
python3 -m playwright install chromium
python3 tests/browser.py
python3 scripts/package.py macos
```

For a local Chromium binary, set CHROME_BIN. For a universal Mac build on Apple silicon, set NSH_INTEL_RUNNER to the Intel release runtime's nsh-macos-app. Use the Linux and Windows x64 runtimes with `python3 scripts/package.py linux windows`. Packaging inserts the Go adapter under the NSH asset directory before signing and archiving. Browser bundles are in dist. GitHub Pages serves docs. The generated ZIPs and script in docs should be rebuilt after changing the extension.

The browser tests run the actual unpacked extension against a silent video fixture with scripted ad cues. They cover mute timing, enabled and disabled controls, unrelated buttons, focus changes, manual override, storage toggles, Hebrew, removal and restoration. NSH tests exercise the desktop interface. The optional TEST_BRIDGE variable points to a local build of the bridge for exercising its native messaging connection in an isolated Chromium profile.

### Release checks

- Apple silicon with macOS 14.4, NSH 0.10.1 and Chromium passed the fixture tests, including the public installed-extension check, native pause and resume, and the desktop request to open the extension test. To repeat the link checks on macOS after packaging, run `python3 tests/desktop_link.py`. This uses a disposable browser profile and the public test page.
- Firefox 150.0.2 ran the temporary extension on a test player with a disabled skip button. The video muted, the button received one click after it was enabled, and the video unmuted. Mozilla’s web-ext lint reported no errors and two compatibility warnings about the optional data collection declaration in older browsers.
- The userscript passed the three playback checks on Firefox 150.0.2 and WebKit 26.4 using a mobile-sized viewport. Run `python3 -m playwright install firefox webkit` and `python3 tests/portability.py` to repeat. Installing a script through a mobile extension manager on a physical device remains untested.
- Windows, Intel Mac and Linux binaries are packaged for testing. Live ad behavior varies with each site's current player. No live ad inventory was used in these checks.

[Chrome installation guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world) · [Firefox temporary installation](https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/) · [Native messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging)
