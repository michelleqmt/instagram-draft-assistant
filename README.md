# Instagram Draft Assistant

A small, single-file browser tool to help you engage with Instagram posts by hand.

It builds a queue of target posts (usernames or post URLs), picks a random comment from your list for each one, and lets you like, comment, and repost to your story yourself — no auto-liking, commenting, or reposting. Each card copies its comment and opens the post in one click. It includes a pacing guard that warns you when you act too fast between posts, and a per-card "Posted in the last 14h" tick box that must be checked before "Copy & open post" and "Mark done" turn on.

Live page: https://michelleqmt.github.io/instagram-draft-assistant/

Quick guide (PDF): [guide.pdf](guide.pdf)

## Use it

Open `index.html` in any browser, or use the live page. No build step.

"Find fresh posts" works only on the live page. The helper refuses `index.html` opened from disk.

1. Paste target usernames or post URLs (one per line).
2. Paste your comment list (one per line).
3. Click "Build queue".
4. For each card: tick "Posted in the last 14h" if the post is new, click "Copy & open post" (or "Copy & open profile" for a username card), paste the comment on Instagram, do your action, then mark it done. Click the comment itself to copy it without opening the post.

Username cards show a note to open the profile and tap the story ring, and have no post preview. Settings (avoid repeating comments, shuffle order, pacing guard cooldown) are saved in your browser.

## Find fresh posts (optional helper)

Instagram does not let a web page read post dates. The optional helper runs on your own computer. It uses a browser where you are logged in, opens each username from your target list, reads the newest posts and their dates, and keeps the posts from the last 14 hours.

Use the live page for this feature: https://michelleqmt.github.io/instagram-draft-assistant/. The helper refuses `index.html` opened from disk. If you open the local file, the page says "Helper not running" even when the helper is running.

The helper only reads public profiles. It does not like, comment, or follow. Automated browsing still goes against Instagram's rules, so check only the profiles you need, keep it slow, and stop if Instagram asks for a security check.

The helper works on Windows and Mac. Follow the steps for your computer.

### Windows

Needs Node.js 20 or newer. Install it from https://nodejs.org (pick the LTS version). Close and reopen the terminal window after the install.

1. Download the repo: open https://github.com/michelleqmt/instagram-draft-assistant, click the green "Code" button, then click "Download ZIP". Unzip the file.
2. Open the `helper` folder in File Explorer. Click the address bar, type `cmd`, and press Enter. A Command Prompt window opens in that folder.
3. Run these commands, one at a time:

```bat
npm install
npm run login
```

`npm run login` opens Google Chrome (or Microsoft Edge) with its own helper profile. Log in to Instagram there yourself, finish any security check, wait for your home feed, then press Enter in the Command Prompt window. The session is saved in `helper\.profile` and is never uploaded.

4. Start the helper:

```bat
npm start
```

Leave that window open. Then open the assistant page, put usernames in Targets, add comments, and click "Find fresh posts". The helper checks each username, builds cards for posts from the last 14 hours, and ticks "Posted in the last 14h" on those cards.

Press Ctrl+C in the Command Prompt window when you are done.

### Mac

Needs Node.js 20 or newer. Install it from https://nodejs.org (pick the LTS version), or run `brew install node` in Terminal.

1. Download the repo: open https://github.com/michelleqmt/instagram-draft-assistant, click the green "Code" button, then click "Download ZIP". Unzip the file.
2. Open Terminal, type `cd ` (with a space), drag the `helper` folder into the Terminal window, and press Enter.
3. Run these commands, one at a time:

```bash
npm install
npm run login
```

`npm run login` opens Google Chrome (or Microsoft Edge) with its own helper profile. Log in to Instagram there yourself, finish any security check, wait for your home feed, then press Enter in Terminal. The session is saved in `helper/.profile` and is never uploaded.

4. Start the helper:

```bash
npm start
```

Leave that window open. Then open the assistant page, put usernames in Targets, add comments, and click "Find fresh posts". The helper checks each username, builds cards for posts from the last 14 hours, and ticks "Posted in the last 14h" on those cards.

Press Ctrl+C in Terminal when you are done.

### Good to know

- The helper needs Google Chrome or Microsoft Edge. If you have neither, install Google Chrome first. It never uses Playwright's test browser, because Instagram's security check does not take clicks there.
- If Chrome is installed in a different folder, set `BROWSER_PATH` to the full path of the Chrome app or `chrome.exe` before you run `npm run login`.
- If you used an older version of the helper, delete the `helper/.profile` folder before `npm run login`. The old helper may have saved a test-browser profile that Google Chrome will not open.
- Stop the helper (Ctrl+C) before you run `npm run login`. Both use the same profile, and only one browser window can use it at a time.
- Results are cached for 5 minutes.
- The helper listens only on `http://127.0.0.1:8787` and answers only the live page and pages opened from `http://localhost` or `http://127.0.0.1`.
- "Find fresh posts" needs the live page. The helper refuses `index.html` opened from disk.
- Log in again with `npm run login` when Instagram ends your session.
- If a username has no post in the last 14 hours, the helper says so in a short message.
- "Helper not running" means the `npm start` window is closed. Start it again.

## Why no auto-liking or commenting

Instagram has no official API for liking, commenting on, or reposting other people's posts, and automated engagement gets accounts banned. This tool keeps you in control of every action.

## License

MIT
