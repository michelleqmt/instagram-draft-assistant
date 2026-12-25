# Instagram Draft Assistant

A small, single-file browser tool to help you engage with Instagram posts by hand.

It builds a queue of target posts (usernames or post URLs), picks a random comment from your list for each one, and lets you like, comment, and repost to your story yourself — no automation, no ban risk from bots. Includes a pacing guard that warns you when you act too fast between posts.

## Use it

Open `index.html` in any browser. No build step, no dependencies.

1. Paste target usernames or post URLs (one per line).
2. Paste your comment list (one per line).
3. Click "Build queue".
4. For each card: copy the suggested comment, open the post on Instagram, do your action, then mark it done.

Settings (avoid repeating comments, shuffle order, pacing guard cooldown) are saved in your browser.

## Why no automation

Instagram has no official API for liking, commenting on, or reposting other people's posts, and automated engagement gets accounts banned. This tool keeps you in control of every action.

## License

MIT