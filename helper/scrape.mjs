const MAX_POSTS = 12;
const PINNED_MAX = 3;

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

export class HelperError extends Error {
  constructor(code, message, status = 502) {
    super(message);
    this.code = code;
    this.status = status;
  }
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
      await assertUsable(page);
      await page.waitForSelector("time[datetime]", { timeout: 8000 }).catch(() => {});

      const raw = await page.evaluate(() => {
        const time = document.querySelector("time[datetime]");
        if (time) return time.getAttribute("datetime");
        const meta = document.querySelector('meta[property="article:published_time"]');
        return meta ? meta.getAttribute("content") : null;
      }).catch(() => null);

      const postedAt = raw ? new Date(raw) : null;
      if (!postedAt || Number.isNaN(postedAt.getTime())) continue;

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
