# Instagram Draft Assistant

A small, single-file browser tool to help you engage with Instagram posts by hand.

It builds a queue of target posts (usernames or post URLs), picks a random comment from your list for each one, and lets you like, comment, and repost to your story yourself — no auto-liking, commenting, or reposting. It includes a pacing guard that warns you when you act too fast between posts, and a per-card "Posted in the last 14h" tick box that must be checked before "Open on Instagram" and "Mark done" turn on.

Live page: https://michelleqmt.github.io/instagram-draft-assistant/

Quick guide (PDF): [guide.pdf](guide.pdf)

## Use it

Open `index.html` in any browser, or use the live page. No build step.

1. Paste target usernames or post URLs (one per line).
2. Paste your comment list (one per line).
3. Click "Build queue".
4. For each card: copy the suggested comment, open the post on Instagram, do your action, then mark it done.

Username cards show a note to open the profile and tap the story ring, and have no post preview. Settings (avoid repeating comments, shuffle order, pacing guard cooldown) are saved in your browser.

## Find fresh posts (optional helper)

Instagram does not let a web page read post dates. The optional helper runs on your own computer. It uses a browser where you are logged in, opens each username from your target list, reads the newest posts and their dates, and keeps the posts from the last 14 hours.

The helper only reads public profiles. It does not like, comment, or follow. Automated browsing still goes against Instagram's rules, so check only the profiles you need, keep it slow, and stop if Instagram asks for a security check.

### Setup (Mac or Windows)

Needs Node.js 20 or newer.

```bash
cd helper
npm install
npx playwright install chromium
npm run login
```

`npm run login` opens a Chromium window. Log in to Instagram there yourself, wait for your home feed, then press Enter in the terminal. The session is saved in `helper/.profile` and is never uploaded.

### Run

```bash
cd helper
npm start
```

Leave that window open. Then open the assistant page, put usernames in Targets, add comments, and click "Find fresh posts". The helper checks each username, builds cards for posts from the last 14 hours, and ticks "Posted in the last 14h" on those cards.

- Results are cached for 5 minutes.
- The helper listens only on `http://127.0.0.1:8787` and only answers the live page and local pages.
- Log in again with `npm run login` when Instagram ends your session.
- If a username has no post in the last 14 hours, the helper says so in a short message.

## Why no auto-liking or commenting

Instagram has no official API for liking, commenting on, or reposting other people's posts, and automated engagement gets accounts banned. This tool keeps you in control of every action.

## License

MIT
