import http from "node:http";
import { openBrowser } from "./browser.mjs";
import { recentPosts, HelperError } from "./scrape.mjs";

const PORT = 8787;
const HOST = "127.0.0.1";
const CACHE_TTL_MS = 5 * 60 * 1000;
const SITE_ORIGIN = "https://michelleqmt.github.io";
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const cache = new Map();
let chain = Promise.resolve();

function enqueue(task) {
  const run = chain.then(task, task);
  chain = run.catch(() => {});
  return run;
}

function originAllowed(origin) {
  return origin === SITE_ORIGIN || LOCAL_ORIGIN.test(origin);
}

function corsHeaders(req) {
  const origin = req.headers.origin;
  const headers = { Vary: "Origin" };
  if (origin && originAllowed(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "GET, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type";
    if (req.headers["access-control-request-private-network"]) {
      headers["Access-Control-Allow-Private-Network"] = "true";
    }
  }
  return headers;
}

function sendJson(req, res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...corsHeaders(req) });
  res.end(JSON.stringify(body));
}

let closing = false;
let session;
let server;

async function shutdown(code = 0) {
  if (closing) return;
  closing = true;
  if (server?.listening) server.close();
  if (session) await session.close().catch(() => {});
  process.exit(code);
}

try {
  session = await openBrowser({
    headless: process.env.HEADLESS === "1",
    onClose: () => {
      console.log("Browser window closed. Run npm start to start the helper again.");
      shutdown(0);
    },
  });
} catch (e) {
  console.error(e.message || "Could not start the browser.");
  if (e.cause?.message) console.error(e.cause.message);
  process.exit(1);
}
const context = session.context;

server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders(req));
    res.end();
    return;
  }
  if (req.method !== "GET") {
    sendJson(req, res, 405, { error: "Method not allowed" });
    return;
  }
  const origin = req.headers.origin;
  if (origin && !originAllowed(origin)) {
    sendJson(req, res, 403, { error: "This page is not allowed to use the helper." });
    return;
  }
  let url;
  try {
    url = new URL(req.url, "http://127.0.0.1");
  } catch {
    sendJson(req, res, 400, { error: "Bad request" });
    return;
  }

  if (url.pathname === "/health") {
    sendJson(req, res, 200, { ok: true });
    return;
  }

  if (url.pathname === "/recent") {
    const user = (url.searchParams.get("user") || "").replace(/^@/, "").trim();
    if (!/^[A-Za-z0-9._]{1,30}$/.test(user)) {
      sendJson(req, res, 400, { error: "Enter a valid Instagram username." });
      return;
    }
    const asked = Number(url.searchParams.get("hours"));
    const hours = Number.isFinite(asked) && asked > 0 ? Math.min(48, Math.max(1, asked)) : 14;
    const key = user.toLowerCase() + ":" + hours;
    const cached = cache.get(key);
    if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
      sendJson(req, res, 200, {
        user,
        hours,
        cached: true,
        checkedAt: new Date(cached.at).toISOString(),
        posts: cached.posts,
      });
      return;
    }
    try {
      const posts = await enqueue(() => recentPosts(context, user, hours));
      const checkedAt = Date.now();
      cache.set(key, { at: checkedAt, posts });
      sendJson(req, res, 200, {
        user,
        hours,
        cached: false,
        checkedAt: new Date(checkedAt).toISOString(),
        posts,
      });
    } catch (e) {
      if (e instanceof HelperError) {
        sendJson(req, res, e.status, { error: e.message, code: e.code });
      } else {
        console.error(e);
        sendJson(req, res, 502, { error: "Lookup failed. Check the helper browser window and try again." });
      }
    }
    return;
  }

  sendJson(req, res, 404, { error: "Not found" });
});

server.on("error", (e) => {
  if (e.code === "EADDRINUSE") console.error("Port " + PORT + " is already in use. Close the other helper and try again.");
  else console.error(e.message);
  shutdown(1);
});

server.listen(PORT, HOST, () => {
  console.log("Instagram draft helper is running at http://" + HOST + ":" + PORT);
  console.log("Keep the browser window open. If Instagram asks you to log in, log in there.");
  console.log("Leave this window open while you use the assistant page.");
});

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
