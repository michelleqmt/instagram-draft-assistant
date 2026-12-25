const MAX_POSTS = 12;
const PINNED_MAX = 3;
const SHORTCODE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const MEDIA_ID_EPOCH_MS = 1314220021721n;

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export class HelperError extends Error {
  constructor(code, message, status = 502) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function dismissLoginPopup(page) {
  const buttons = page.getByRole("button", { name: /^(Not now|Not Now|Close|Dismiss)$/ });
  const count = Math.min(await buttons.count().catch(() => 0), 5);
  for (let i = 0; i < count; i++) {
    const button = buttons.nth(i);
    if (await button.isVisible().catch(() => false)) {
      await button.click({ timeout: 2000 }).catch(() => {});
      return;
    }
  }
  const dialog = page.locator('[role="dialog"]').first();
  if (await dialog.isVisible().catch(() => false)) {
    await page.keyboard.press("Escape").catch(() => {});
  }
}

function validDate(value, now) {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(value);
  const time = date.getTime();
  if (Number.isNaN(time)) return null;
  if (time > now + 24 * 3600000 || time < Date.UTC(2010, 9, 1)) return null;
  return date;
}

function dateFromShortcode(code) {
  let id = 0n;
  for (const ch of code) {
    const digit = SHORTCODE_ALPHABET.indexOf(ch);
    if (digit < 0) return null;
    id = (id << 6n) | BigInt(digit);
  }
  if (id === 0n) return null;
  return new Date(Number((id >> 23n) + MEDIA_ID_EPOCH_MS));
}

async function assertUsable(page) {
  if (/\/accounts\/login/.test(page.url())) {
    throw new HelperError("NOT_LOGGED_IN", "Not logged in. Run npm run login in the helper folder, then try again.", 401);
  }
  if (/\/challenge\//.test(page.url())) {
    throw new HelperError("CHECKPOINT", "Instagram asked for a security check. Open the helper browser window, finish it, then try again.", 409);
  }
  const passwordFields = await page.locator('input[type="password"]').count().catch(() => 0);
  if (passwordFields > 0) {
    throw new HelperError("NOT_LOGGED_IN", "Not logged in. Run npm run login in the helper folder, then try again.", 401);
  }
}

export async function recentPosts(context, username, hours) {
  const page = await context.newPage();
  try {
    await page.goto(`https://www.instagram.com/${username}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForSelector('a[href*="/p/"], a[href*="/reel/"]', { timeout: 12000 }).catch(() => {});
    await dismissLoginPopup(page);
    await assertUsable(page);

    const bodyText = await page.evaluate(() => (document.body ? document.body.innerText : "")).catch(() => "");
    if (/Sorry, this page isn't available/i.test(bodyText)) {
      throw new HelperError("PROFILE_NOT_FOUND", "@" + username + " was not found.", 404);
    }
    if (/This account is private/i.test(bodyText)) {
      throw new HelperError("PRIVATE_PROFILE", "@" + username + " is private. Only public profiles work.", 403);
    }

    const candidates = await page.evaluate((max) => {
      const out = [];
      const seen = new Set();
      for (const a of document.querySelectorAll("a[href]")) {
        const match = (a.getAttribute("href") || "").match(/^(?:\/[^/]+)?\/(p|reel|tv)\/([A-Za-z0-9_-]+)/);
        if (!match || seen.has(match[2])) continue;
        seen.add(match[2]);
        out.push({ code: match[2], kind: match[1] === "reel" ? "reel" : "p" });
        if (out.length >= max) break;
      }
      return out;
    }, MAX_POSTS);

    const now = Date.now();
    const posts = [];
    let oldStreak = 0;

    for (let i = 0; i < candidates.length; i++) {
      const { code, kind } = candidates[i];
      const url = `https://www.instagram.com/${kind}/${code}/`;
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
      await dismissLoginPopup(page);
      await assertUsable(page);
      await page.waitForSelector('time[datetime], meta[property="article:published_time"]', { timeout: 6000 }).catch(() => {});

      const raw = await page.evaluate(() => {
        const time = document.querySelector("time[datetime]");
        if (time && time.getAttribute("datetime")) return time.getAttribute("datetime");
        const meta = document.querySelector('meta[property="article:published_time"]');
        if (meta && meta.getAttribute("content")) return meta.getAttribute("content");
        for (const script of document.querySelectorAll("script")) {
          const match = (script.textContent || "").match(/"(?:taken_at|taken_at_timestamp)"\s*:\s*(\d{9,11})/);
          if (match) return "unix:" + match[1];
        }
        return null;
      }).catch(() => null);

      let postedAt = null;
      if (typeof raw === "string" && raw.startsWith("unix:")) {
        postedAt = validDate(Number(raw.slice(5)) * 1000, now);
      } else {
        postedAt = validDate(raw, now);
      }
      if (!postedAt) postedAt = validDate(dateFromShortcode(code), now);
      if (!postedAt) continue;

      const ageHours = (now - postedAt.getTime()) / 3600000;
      if (ageHours <= hours) {
        posts.push({
          url,
          shortcode: code,
          postedAt: postedAt.toISOString(),
          ageHours: Math.max(0, Math.round(ageHours * 10) / 10),
        });
        oldStreak = 0;
      } else {
        oldStreak++;
        if (oldStreak > PINNED_MAX) break;
      }

      if (i < candidates.length - 1) await sleep(1500 + Math.random() * 2000);
    }

    posts.sort((a, b) => new Date(b.postedAt) - new Date(a.postedAt));
    return posts;
  } finally {
    await page.close().catch(() => {});
  }
}
