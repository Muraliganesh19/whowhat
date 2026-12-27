# Who What

Read README.md first: it covers how every game goes, playing on the same Wi-Fi, the platform page and how to add a game, how each game plays, how site/trivia/index.html is organized, the state model, both transports (the room servers and public MQTT relays), deploying, decisions made and the roadmap.

- site/ is the static site: index.html is the platform home, site/trivia/ is Trivia Night, site/math/ is Math Battle, site/fact/ is Fact or Fake, shared.css and shared.js hold what every game shares, and quick.css and quick.js are the engine of the quick games, Math Battle and Fact or Fake. No build step.
- Every game goes the same way: welcome screen in pictures, Online or Local (one screen, or own devices on one Wi-Fi), setup, play with Pause and Invite in the top bar, final scores with Play again. Those screens and what they say are in shared.js, never in one game, and dev/tests/flow.js checks them for every game. A new game needs all three ways to play.
- A change to shared.css or shared.js affects every game, and one to quick.css or quick.js both quick games. A room code's first letter says which game it is for (ROOM_GAMES in shared.js).
- worker/room.mjs has the rules of a room. Two servers use them: worker/index.js (the Cloudflare Worker and Room Durable Object, set up in wrangler.jsonc) and lan/server.mjs (`npm run lan`, for the same Wi-Fi). Change a rule there, never in one of the servers.
- One `npm install` at the root. `npm run cf:dev` runs local Cloudflare, `npm run lan` the same-Wi-Fi server and `npm run dev` the relay setup. Run `npm test`, `npm run test:cf` and `npm run test:lan` after changes. GitHub Actions does the same, then deploys main.
- No game has a human host. The app runs it, judges the answers and gives the points, so no step may wait for a person. In Trivia Night, `auto()` and `beat()` do that. In code, "host" means the page that runs the game.
- Host-only handlers must ignore player pages (`PHONE`). Anything from the network must be escaped and validated, in the page and in worker/room.mjs.
