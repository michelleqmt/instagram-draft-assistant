import { openBrowser } from "./browser.mjs";

let session;
let closing = false;

async function quit(code = 0) {
  if (closing) return;
  closing = true;
  if (session) await session.close().catch(() => {});
  process.exit(code);
}

try {
  session = await openBrowser({
    headless: false,
    control: false,
    url: "https://www.instagram.com/",
    onClose: () => quit(0),
  });
} catch (e) {
  console.error(e.message || "Could not start the browser.");
  if (e.cause?.message) console.error(e.cause.message);
  process.exit(1);
}

console.log("");
console.log(`A ${session.name} window is open. Log in to Instagram there (finish any security check).`);
console.log("When the Instagram home feed is showing, come back here and press Enter to save the session.");
console.log("");

process.stdin.resume();
process.stdin.once("data", () => quit(0));
process.on("SIGINT", () => quit(0));
process.on("SIGTERM", () => quit(0));
