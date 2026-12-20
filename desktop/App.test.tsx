import { expect, open, test } from "nsh/test";
test("offers setup, settings, language and playback",async()=>{
  const app=await open("./App.tsx");
  expect(app.texts()).toContain("HushSkip");
  expect(app.texts()).toContain("Mute ads");
  await app.press("Language");
  expect(app.texts()).toContain("השתקת פרסומות");
  await app.press("Playback test");
  expect(app.openedUrls()).toContain("https://akeyo.io/HushSkip/test.html");
});
