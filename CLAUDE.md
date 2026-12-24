# Who What

Read README.md first: it covers the platform page and how to add a game, how Trivia Night and Math Battle play, how site/trivia/index.html is organized, the state model, both transports (Cloudflare room server and public MQTT relays), deploying, decisions made and the roadmap.

- site/ is the static site: index.html is the platform home, site/trivia/ is Trivia Night, site/math/ is Math Battle, and shared.css and shared.js hold what the games share. No build step.
- A change to shared.css or shared.js affects every game. A room code's first letter says which game it is for (ROOM_GAMES in shared.js).
- worker/index.js is the Cloudflare Worker and the Room Durable Object. wrangler.jsonc ties them together.
- One `npm install` at the root. `npm run cf:dev` runs local Cloudflare and `npm run dev` the relay setup. Run both `npm test` and `npm run test:cf` after changes. GitHub Actions does the same, then deploys main.
- Trivia Night has no human host. `auto()` and `beat()` in site/trivia/index.html run the game, so no step may wait for a person. In its code, "host" means the page that runs the game.
- Host-only handlers must ignore player pages (`PHONE`). Anything from the network must be escaped and validated, in the page and in the Worker.
