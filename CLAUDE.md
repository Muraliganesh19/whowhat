# Who What

Read README.md first: it covers how the game plays, how site/index.html is organized, the state model, the relay protocol, content and genre packs, decisions made and the roadmap.

- The app is site/index.html (no build step). Deploy the site/ folder.
- Local tools and tests are in dev/: `npm install`, then `npm run dev` or `npm test`.
- Run `npm test` after changes. Host-only handlers must ignore player pages (`PHONE`), and anything from the relay must be escaped and validated.
