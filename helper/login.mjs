import { chromium } from "playwright";
import { PROFILE_DIR, launchOptions } from "./browser.mjs";

let context;
try {
  context = await chromium.launchPersistentContext(PROFILE_DIR, { ...launchOptions, headless: false });
} catch (e) {
  console.error("Could not start the browser. Run: npx playwright install chromium");
  console.error(e.message);
  process.exit(1);
}

let closing = false;
async function close(code = 0) {
  if (closing) return;
  closing = true;
  await context.close().catch(() => {});
  process.exit(code);
}

context.on("close", () => {
  if (!closing) {
    closing = true;
    process.exit(0);
  }
});

const page = context.pages()[0] || await context.newPage();
await page.goto("https://www.instagram.com/", { waitUntil: "domcontentloaded" }).catch(() => {});

console.log("");
console.log("A browser window is open. Log in to Instagram there (finish any security check).");
console.log("When the Instagram home feed is showing, come back here and press Enter to save the session.");
console.log("");

process.stdin.resume();
process.stdin.once("data", () => close(0));
