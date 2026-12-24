# Who What

A comic-book styled site of party games for game night. The home page is a grid of game cards. Each game lives in its own folder as plain web pages, with no build step. On Cloudflare, a small Worker adds one private room server per game. Anywhere else, the games fall back to free public relays.

**Games**
- **Trivia Night** (playable): four rounds of team trivia with buzzers, then a mystery-card hero auction and a squad reveal. Nobody has to host: the app checks answers, keeps score and moves the game on.
  - Online mode: everyone plays on their own phone or laptop, anywhere.
  - Local mode: one big shared screen, with teams buzzing by phone, keyboard or tap.
  - Solo or teams: 2 to 4 teams, or solo with 2 to 6 players, where each player is their own team.
  - Genres: Marvel is playable. DC, Bollywood, Anime and Sitcoms are "Coming soon" placeholders.
- **Math Battle** (playable): everyone gets the same BODMAS sum, and the fastest correct answer wins the point. 1 to 12 players, each on their own phone or laptop, and the host can play too.
- **Coming soon** (placeholder cards only): Emoji Charades, Sketch Panic, Fact or Fake, Map Dash, Hum It, and Hero Auction as a standalone game.

Status as of December 2026: Trivia Night (in both modes) and Math Battle work end to end, tested two ways: against local Cloudflare running the real room server, and against local stand-in relays (see [Tests](#tests)). The Cloudflare setup is written and tested locally but not yet deployed: that needs a Cloudflare account and a GitHub repo (see [Deploying](#deploying)).

---

## Contents

- [Quick start](#quick-start)
- [Project layout](#project-layout)
- [The platform page and adding a game](#the-platform-page-and-adding-a-game)
- [Trivia Night: how it plays](#trivia-night-how-it-plays)
- [Math Battle](#math-battle)
- [How the code is organized](#how-the-code-is-organized)
- [State](#state)
- [Networking: phones and online play](#networking-phones-and-online-play)
- [Cloudflare: the room server](#cloudflare-the-room-server)
- [Content: questions, auction and genres](#content-questions-auction-and-genres)
- [Design system](#design-system)
- [Tests](#tests)
- [Deploying](#deploying)
- [Decisions made so far](#decisions-made-so-far)
- [Backend choice](#backend-choice)
- [Roadmap](#roadmap)
- [Known limits and caveats](#known-limits-and-caveats)
- [Conventions for changes](#conventions-for-changes)

---

## Quick start

You need Node.js 22.19 or newer (Wrangler requires it). From the project folder:

```bash
npm install
```

```bash
npx playwright install chromium
```

Then pick how to run it:

```bash
npm run cf:dev
```

`npm run cf:dev` runs local Cloudflare (Wrangler) at http://localhost:8787. That's the site plus the real room server, exactly as deployed. Open http://localhost:8787/trivia/ to start a game, and the same address with `?join` in another window as a player.

```bash
npm run dev
```

`npm run dev` instead serves `site/` at http://localhost:8080 with two local MQTT relays, the setup used on hosts without the room server (like Netlify). It prints the links for starting a game and for joining as a player. Their `broker` parameter points the game at the local relays. Without it, the game would use the real public relays.

To run the automated games:

```bash
npm test
```

```bash
npm run test:cf
```

`npm test` plays them over the local relays, and `npm run test:cf` over local Cloudflare.

There is no build step. Edit the files in `site/` or `worker/` and reload.

---

## Project layout

```
who-what/
├── README.md            this file
├── CLAUDE.md            pointer for Claude Code
├── package.json         npm scripts and dev tools (one npm install covers everything)
├── wrangler.jsonc       Cloudflare config: serve ./site, route rooms to the Durable Object
├── worker/
│   └── index.js         the Worker: /api/health and the Room Durable Object
├── .github/workflows/
│   └── ci.yml           tests on every push and pull request, deploy to Cloudflare from main
├── netlify.toml         only used if the project is connected to Netlify instead
├── site/                everything the website serves
│   ├── index.html       platform home: logo, room-code box, grid of game cards
│   ├── shared.css       the look every game shares
│   ├── shared.js        the code every game shares: helpers, sound, room codes, networking, dialogs
│   ├── qrcode.js        QR code generator (qrcode-generator 1.4.4, MIT, vendored)
│   ├── trivia/
│   │   └── index.html   Trivia Night: markup, styles and script
│   └── math/
│       ├── index.html   Math Battle: markup, styles and script
│       └── questions.js the sums: patterns, answers and worked steps
└── dev/                 local tools, never deployed
    ├── lib.js           static server for site/ + local MQTT relays (aedes)
    ├── dev.js           npm run dev
    ├── run-tests.js     npm test / npm run test:cf
    └── tests/
        ├── util.js
        ├── platform.js
        ├── autopilot.js
        ├── local-game.js
        ├── online-game.js
        ├── hidden-heroes.js
        ├── solo.js
        ├── math.js
        ├── regressions.js
        └── room-server.js   Cloudflare only
```

---

## The platform page and adding a game

`site/index.html` is small and self-contained:

- **Header:** the Who What logo, a tagline and a room-code box.
- **Grid:** cards built from the `GAMES` array.
- **Footer.**

Each `GAMES` entry is `{id, name, col, blurb, tags, ready, href}`. The card art is an inline SVG in the `ART` map, keyed by `id` and drawn on a 320 × 180 canvas. The first entry is the featured card, which spans two columns and two rows on wider screens. Playable cards (`ready: true`) link to `href`. The others show "Coming soon" and explain that when tapped.

**To add a game**
1. Create `site/<game>/index.html`. Load `../shared.css`, then `../qrcode.js` and `../shared.js`, and copy the top bar from Math Battle, including the `‹ Who What` link back to `../index.html`.
2. Add or update its `GAMES` entry. Set `ready: true` and `href: '<game>/index.html'` once it's playable.
3. Add a test in `dev/tests/` and list it in `dev/run-tests.js`.
4. If the game has rooms, give it a letter in `ROOM_GAMES` in `site/shared.js` (see below). If its players send a new kind of message, add the type and its fields to `worker/index.js`, which drops everything it doesn't know.

**Room codes:** the first letter says which game a code belongs to. Math Battle codes start with **M**. Trivia Night has every other letter. `ROOM_GAMES` in `site/shared.js` holds the list, `newRoom(game)` makes codes that follow it, and `otherGame()` sends a player who opens a code on the wrong game's page to the right one, so every join box takes any code. Each letter leaves about 13,800 codes for its game.

**What the games share:** `shared.css` has the colors, type, top bar, panels, buttons, clock, dialogs, join panel and player-screen basics. `shared.js` has `$`, `esc`, `btn`, `burst`, sound (`SFX`), both transports, room codes, `pickDev()`, `seatTag()`, `qrSvg()`, `toast`, `ask` and `confetti`. It is a plain script, so its names are visible to every page that loads it. The home page keeps its own styles and only uses the room-code helpers.

Links between pages use explicit `index.html` paths (`trivia/index.html`, `../index.html`), so they work on any static host and in the claude.ai preview.

---

## Trivia Night: how it plays

About 40 minutes, for 2 to 4 teams (4 works best) or 2 to 6 solo players. The highest combined score across all four rounds wins.

**The app is the host**
- **It runs everything:** after **Start the game**, the app opens the buzzers, runs every clock, checks the answers, adds and takes off points, and moves on to the next screen by itself. If nobody touches anything, a game still reaches the final screen, in about 35 minutes.
- **Answers are picked, not spoken:** the team that buzzes picks from choices on the screen, so the app can judge them. There are 4 choices in rounds 1 and 3, and 6 in round 2.
- **The person who starts an online game can play too:** the "Are you playing too?" panel on the setup screen gives them a team, or a solo spot, on that same screen.
- **What people can still do:** **Pause** stops every clock, and → (or the skip button) cuts a wait short. Nobody can change a score or judge an answer.
- **Keep that tab open and in front:** the game runs in the browser tab that started it.

**Solo or teams** (chosen on the setup screen)
- **Teams:** players pick one of the teams on their phone. Any number of people can share a team.
- **Solo:** there are no teams to pick. Each player types a name on their own phone or laptop and gets their own score, buzzer and coins. In Local mode, names can also be typed in on the setup screen for people who use the keyboard. The rules below say "team", and in solo that means one player.
- **Joining late:** a new solo player can join at any time until the auction is dealt. Someone who lost their phone gets their spot back by typing the same name on another one.
- **Limits:** solo stops at 6 because the auction only has enough heroes for 6 squads. Switching between solo and teams starts a new game.

**Buzzer rules for rounds 1 to 3**
- The first team to buzz gets 10 seconds to pick an answer from the choices.
- A right answer earns that question's points. In rounds 1 and 3, the team then gets one bonus pick for 1 more point. A wrong bonus pick costs nothing.
- A wrong answer, or running out of time, costs 1 point and locks that team out of the question. Everyone else can buzz again, with the wrong choice crossed out and at least 5 seconds on the clock.
- If nobody gets it within 20 seconds, or only one choice is left, the answer is shown and nobody scores.

| Round | What happens | Points |
|---|---|---|
| 1. Guess the Movie | 10 clues: emoji, 3-word plot, or place and year | 3, plus 1 for the release year (no bonus when the year is in the clue) |
| 2. Guess the Character | 8 characters, 5 clue cards each: weapon, home, team, signature trait, actor's first name. Each card has its own 15-second clock. | 5, 4, 3, 2 or 1, depending on how many clues were showing. A wrong pick locks the team out for the rest of that character. |
| 3. Guess the Dialogue | 10 lines: who said it, which movie, or finish the line | 2, plus 1 for the bonus pick: the movie, or who says it when the question was the movie |
| Break | 5-minute timer and standings | |
| 4. Hero Auction | Teams bid coins on mystery color cards to build a 4-hero squad, then the squads are revealed | 15, 10, 6, 3, 1, 0 by squad power |

**Auction rules**
- **Start:** each team has 30 coins and needs 4 heroes.
- **Lots:** there are teams × 4 lots, one of them a gray wild card placed mid-round. Each lot shows only a color.
- **Bidding:** an open auction going up 1 coin at a time. The 10-second clock resets after every bid.
- **Spending guard:** a team must keep 1 coin for each empty slot, so the highest it can bid is `coins − (empty slots − 1)`.
- **Leftovers:** empty slots at the end get random unclaimed heroes for free.
- **Reveal:** fill free slots, flip each team, draw the wild card hero, announce synergy pairs (+3 each), then rank by power. Ties go to the team with more coins left. Teams still tied share the place.

**Defaults the original plan didn't cover**
- **5–6 solo players:** these add five more heroes, plus two synergy pairs that only apply when those heroes are in play.
- **Lower places:** 5th place gets 1 point and 6th gets 0.

**Waits between screens** are in `PACE`, in seconds: rules 45, round intro 20, get ready 3, answer shown 7, round scores 12, break 300, before the deal 45, before each lot 3, after each lot 4, each reveal step 5. The question, answer, clue and bid clocks are set on the setup screen.

**Keyboard**
- **Local:** team buzz keys default to Q, P, Z, M, G and J. 1 to 6 picks an answer, Space pauses and → skips a wait.
- **Online:** Space or Enter buzzes and bids for your own team, 1 to 6 picks an answer, and → on the starting screen skips a wait. Pause is a button on that screen.

---

## Math Battle

A quick game of about 5 minutes for 1 to 12 players. Everyone sees the same sum at the same moment, and the fastest correct answer wins the point.

**How it plays**
- **Joining:** the host opens Math Battle and presses **Host**. Players scan the QR code or enter the room code, then type a name. The host can join in from the same screen, and can also play alone for practice.
- **Settings:** 5, 10 or 15 sums, Easy or Tricky, and 10, 20 or 30 seconds for each sum.
- **Answering:** each player gets a number pad, or can type on a keyboard. There is one try per sum. A wrong answer means sitting that sum out.
- **After each sum:** the winner, everyone's times and the BODMAS working are shown, one step at a time. The next sum starts by itself after 6 seconds, unless the host pauses.
- **At the end:** most points wins. Equal scores share the place.

The host's keyboard: Space starts, continues and moves on. If the host is playing, digits, Backspace and Enter answer.

**The sums** (`site/math/questions.js`) come from the lists in `PATTERNS`. Easy has two operations, and Tricky has three, or a square. Every number on the way is whole and at least 1. Each sum is a small tree, and its text, brackets, answer and steps all come from that tree. To add a kind of sum, add a line to `PATTERNS`: the test checks 600 sums against JavaScript's own arithmetic every time.

**Who was fastest:** each screen times its own player from the moment the sum appears, so a slow connection doesn't cost anyone the point.
- After the first right answer, the host waits 0.7 seconds (`GRACE_MS`) for one that was given sooner but arrives later. It doesn't wait if everyone has answered.
- A player's time can be at most 1.5 seconds (`LAG_MS`) less than what the host measured, so a made-up time can only gain that much.

**State:** `S = { v, view, room, hostKey, players:[{pid, name, color, dev, me, pts, best}], set:{n, level, secs}, g, saved }`, saved under `who-what-math-v1`. `g` is the game in play: `{ id, n, qs, i, ph, at, ans:[{pid, ms, ok}], due, win, hold }`, where `ph` goes ready → open → done. Reloading the host's page pauses the game and swaps the current sum for a new one. After two hours, the players are cleared.

**One view for everyone:** `gameState()` builds what is sent to players, and the host draws its own screen from the same object. Players rebuild it field by field in `readState()`. The answer and the steps are only in it once the sum is over.

---

## How the code is organized

This section covers Trivia Night. Everything is in `site/trivia/index.html`, in this order:

1. `<style>`: all CSS, written as flat rules. See [Design system](#design-system).
2. Static markup: top bar (`#top`, `#nav`, tools), `#stage` (views render here), `#board` (team chips), `#modal`, `#toast`.
3. `qrcode.js` and `shared.js`, both from the folder above. The helpers, sound, networking and dialogs that Math Battle also uses are in `shared.js`.
4. One `<script>` wrapped in `{ … }`, with these sections (search for the `/* ---------- name ---------- */` comments):

| Section | What's in it |
|---|---|
| game content | `R1`, `R2`, `R3` questions, `STAGES`, `ROUND` config, auction data (`COL`, `BASE`, `EXTRA`, `WILD`, `SYN`, `APTS`), `GENRES`, `HERO` lookup, team defaults, `PLAN` (running order) |
| helpers | `bgOf` (card color fill), `lotColor`, `total`, `active`, `seatName`. In `shared.js`: `$`, `esc` (HTML-escape), `shuffle`, `btn()`, `burst()` (comic starburst SVG) |
| state | `S` (the game), `fresh()`, `save()`/`load()` (localStorage), `commit(fn)` (mutate, save, render) |
| clocks | `C.main` (question or bid), `C.ans` (picking an answer) and `C.flow` (the wait before the app moves on), with `cStart`, `cPause`, `cResume`, `cStop`, and `paintClocks()` on a 100 ms interval. They live outside `S`. |
| sound (`shared.js`) | Web Audio tones in `SFX` (buzz, right, wrong, tick, gavel, fanfare…) |
| phones: MQTT client (`shared.js`) | `mqttClient()`, a minimal MQTT 3.1.1-over-WebSocket client, and `relay()`, which connects to two brokers at once and drops duplicates |
| phones: the game screen side | `netStart`/`netStop`, `bcast()` (publish state), `hostMsg()` (handle buzz, answer, bid, hi), `phoneState()`, `mirrorState()`, the join panel and QR code |
| phones: the player side | `phoneBoot`, `phoneJoin`, `phoneRender` (compact buzzer for Local), `phInfo` (what a player can do right now: a button, or answers to pick from), `cleanMirror` + `mirrorRender` (full game view for Online), player key and tap handlers |
| small UI (`shared.js`) | `toast`, `modal`, `ask` (confirm dialog), `confetti` |
| navigation | `go(view)`, `resume()`, `stopClocks()` |
| the app runs the game | `PACE` (how long each wait is), `beat()` (the wait that is on now and what follows it), `auto()` (starts the clock each moment needs, before every redraw), `skip()`, `hold()` (pause), `stayAwake()` |
| playing from the game screen | `mySeat()`, `myBar()`: the buzzer, choices and bids of the person who started an online game |
| rounds 1–3 | `qBegin`, `qStart`, `buzz`, `choices` and `rightOf` (what can be picked, and what is right), `pick` (judges and scores), `endQ`, `timeUp`, `qNext`, `stageUp` (round 2) |
| auction | `auDeal`, `auOpen`, `auBid`, `auClose`, `auNext` |
| reveal | `buildReveal` (random fills, wild draw and synergies are decided up front), `rvNext` (step machine), `award`, `drawAnim` |
| views | one function per view, returning an HTML string: `homeView`, `setupView`, `rulesView`, `qView`, `breakView`, `auView`, `rvView`, `finalView`, plus the home-screen art (`globeSvg`, `personF`, `personB`, `demoSlides`) and the `VIEWS` map |
| render | `board()` and `render()`, which redraws `#stage` and `#board` and calls `bcast()` |
| actions | the `A` map of click actions (`data-a="…"` on buttons), and keyboard and input handlers |
| boot | starts in player mode if the URL has `?room=` or `?join`. Otherwise it loads the saved game and always opens on the home screen, with a Continue button when a game is in progress. |

**Views:** `home`, `setup`, `rules`, `r1`, `r2`, `r3`, `break`, `r4`, `reveal`, `final`.

**How it runs itself:** every change redraws the page, and `render()` calls `auto()` first. `auto()` looks at `S`, works out which clock this moment needs and starts it if it isn't running. When a clock runs out it changes `S`, which redraws, which starts the next clock. Nothing about the flow is stored apart from `S`, so a reload carries on from the same place. To add a step, give it a line in `beat()` and a time in `PACE`. Never add a step that waits for a person.

**"Host" in the code** (`hostMsg`, `hostKey`, `role=host`, the `host` topic) means the page that runs the game, not a person.

**Player pages:** `?room=ABCD` joins that room, and `?join` shows a room-code form. The page that runs the game builds the join link and QR code from its own address.

---

## State

`S` is plain JSON, saved to localStorage under `marvel-trivia-night-v1` after every change. The key predates the rename and is kept so saved games still load.

```js
S = {
  v: 1, auto: 1, view, resume,         // auto: saved by the version without a host. resume: view to go back to from home
  mode: 'local' | 'online', genre: 'marvel',
  solo,                                // true: every entry in teams is one player
  n,                                   // how many are in play: 2–4 teams, or 2–6 solo players
  teams: [ { name, color, key, dev, s: { r1, r2, r3, r4 } } × 6 ],   // only the first n are used; dev: the solo player's device id
  tn,                                  // team names, kept while in solo
  set: { q, a, stage, bid, coins },    // clock seconds and auction coins
  room, phones,                        // 4-letter room code; phone buzzers on or off
  you, dev,                            // online, the person at the game screen: their team, or their device id in solo
  q: { r1, r2, r3: { i, ph, buzz, locked:[], win, got, bonus, st, timeout, opts:[], tried:[] } },
     // ph: intro → ready → open ⇄ buzz → (bonus) → done … → end ; st = round 2 clue stage 1–5
     // opts: the choices on screen, shuffled. tried: the wrong ones already picked
  au: { lots:[{h}|{w:1}], i, ph, bids:[{t,a}], coins:[], own:[[lotIndex]], res:[{t,p}|null] } | null,
     // ph: ready → open → sold | unsold … → done
  rv: { sq:[[{h,free}|{w:1}]], st, flipped, wild, wo, syn:[{t,a,b}], shown, drawn, ranks } | null
     // st: squads → fill → flip → wild → syn → rank
}
```

- **Changing state:** every change goes through `commit(() => { … })`. That keeps saving and rendering in one place, and rendering is what keeps the game moving.
- **Old saves:** a game saved before December 2026, when a person was the host, has no `auto`. `start()` brings it up to date: the answer clock goes from 5 to 10 seconds, and a buzz that was waiting to be judged goes back to open buzzers.
- **Team count:** changing it resets the auction and clears every team's `r4` points.
- **Solo seats:** `takeSeat()` gives a device the first empty seat, or a new one, and `dropPlayer()` removes one and moves the others up.
- **Buzz keys:** `fixKeys()` keeps all six keys different, including those of teams not in play yet.
- **Clocks:** these are deliberately not in `S`. After a reload, `auto()` starts the current one again from the top. Pausing isn't saved either.
- **claude.ai preview:** `window.claude.hot` is only used by that copy, to keep state across republishes. It does nothing on Netlify.

---

## Networking: phones and online play

This is written for Trivia Night. Math Battle uses the same transports, topics and `hi` message, with its own `state` (marked `g: 'math'`) and only `ans` as the player's move. On the public relays it also republishes every 2 seconds while a sum is open, because a lost message would matter more there.

There are two transports with the same interface, so game code doesn't care which one is in use:

- **Cloudflare room server** (`cfRelay()`), used when `/api/health` answers. See [Cloudflare: the room server](#cloudflare-the-room-server).
- **Free public MQTT relays** (`relay()`), used everywhere else: Netlify, a plain file server, or when `?broker=` is in the address. Setup needs no account:

```js
BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt']
```

**How messages flow**
- **Both relays at once:** every client connects to both and publishes to both. Each message carries a random `id`, and the receiver drops the second copy. If one relay is down, the game keeps working. This failover was tested by killing and restarting relays mid-game.
- **Override:** `?broker=url1,url2` replaces the list, which is how the local relays are used.
- **Topics:** `mtn-trivia/v1/<ROOM>/host` (the page that runs the game → players, retained so a new phone gets the latest state at once) and `mtn-trivia/v1/<ROOM>/in` (players → that page).

| Message | Direction | Fields |
|---|---|---|
| `state` | host → players | `ts` (increasing; players ignore older ones), `v` (view), `n`, `teams:[{n,c,s}]`, `mode`, `clk`/`aclk`/`fclk` (snapshots of the three clocks), `hold` (1 while paused), `q` (round info, clue once shown, choices after a buzz, answer once done), `au` (current lot color, top bid, coins, squad colors), and in Online mode `full` (see below) |
| `hi` | player → host | `dev` (device id), `team`, `need` (1 asks the host to resend state), and in solo `name` (asks for a seat, or renames the player) |
| `buzz` | player → host | `dev`, `team`, `k` (`r1:3` style key of the question the player saw) |
| `bid` | player → host | `dev`, `team`, `k` (`r4:5` style lot key), `a` (the amount on the player's button) |
| `ans` | player → host | Trivia Night: `dev`, `team`, `k` (`r1:3:buzz` or `r1:3:bonus`), `a` (which choice, counted from 0). Math Battle: `dev`, `k` (which game and sum), `a` (the answer), `ms` (how long the player took) |

- **Solo:** `state` also has `solo`, `closed` (no free seat) and, for each player, `d`: a short hash of their device id, which is how a phone finds its own seat. The host goes by `dev` and ignores `team`, so on the room server nobody can buzz or answer for someone else. Each browser tab counts as its own device (`pickDev()`).
- **Stale actions:** the host ignores a buzz, answer or bid whose `k` doesn't match the current question or lot, so a late message can't land on the next one. It also ignores a bid whose `a` is no longer the next price, so when two teams tap at once, the slower one sees the new price instead of paying more than it agreed to.
- **Heartbeats:** the host republishes every 10 seconds. Players say hi every 15 seconds. A phone counts as joined if it was heard from in the last 45 seconds. A player page that hears nothing from the host for 25 seconds says so. None of this applies to the room server, which reports joins, leaves and a lost host itself.

**Local and Online player screens**
- **Local:** the player page shows a compact buzzer, built from `state.q` and `state.au`.
- **Online:** the host also sends `full`, from `mirrorState()`: a cut-down copy of `S`. The player page checks and rebuilds it with `cleanMirror()`, then renders the host's own view functions read-only, with the Pause and skip buttons left out, plus a sticky action bar. The bar always shows the clock, and in the auction it shows every team's coins, your squad and your highest possible bid.

**Privacy and safety**
- **Hidden heroes:** `mirrorState()` sends lots as colors only, `{c}`. Reveal cards include a hero name only once that team is flipped, and the wild hero only once drawn. Players never receive a hero before it's shown, and the `hidden-heroes` test checks this.
- **Untrusted input:** anyone with the room code can publish to the room, so everything from the relay is treated as untrusted. Text goes through `esc()`, colors through `safeC()`, numbers are coerced, and `cleanMirror()` rebuilds the mirrored state field by field.
- **Which choice is right** isn't sent until the answer is shown: players get the choices, and the page that runs the game checks the pick.
- **Questions in the source:** the questions and answers are in the page itself, so a determined player could read them. Moving content onto a server fixes this (see [Roadmap](#roadmap)).

**Other limits**
- **Fairness in Trivia Night:** a buzz is credited when it reaches the page that runs the game. The person playing on that page has no delay, so they win near-ties. Between two other players, a near-tie goes to the faster connection.
- **Blocked networks:** some strict networks, like offices and hotels, block ports 8084 and 8884. Keyboard keys and taps still work there.

---

## Cloudflare: the room server

`wrangler.jsonc` serves `site/` as static assets and sends everything else to `worker/index.js`.

- **Static files:** any request that matches a file is served by Cloudflare directly and never runs the Worker. That's free and unlimited. Old `…/index.html` links redirect to the folder address with the query string kept, so join links keep working.
- **Health check:** `GET /api/health` returns `{ok:true, rooms:true}`. The game calls it once at load (`detectCF()`) to decide which transport to use.
- **Rooms:** `GET /api/room/<CODE>/ws` (a WebSocket) reaches the Durable Object named after the room code: class `Room`, SQLite-backed, as the free plan requires.

**What a room does**
- **Host-owned rooms:** the host connects with `role=host&key=<S.hostKey>`. The first key to arrive claims the room code, stored in the object's storage. A different key gets the socket closed with code **4003**, and the game then picks a new room code by itself. Players can't pose as the host.
- **Relaying:** host messages on topic `host` go to every player, and the latest one is kept in memory for players who join later. Player messages on topic `in` (`hi`, `buzz`, `bid`, `ans`) are rebuilt from known fields only and forwarded to the host. Each forwarded message is stamped with the connection's device id (so it can't be faked) and `sat`, the server's arrival time, ready for fair buzzing.
- **Presence** (topic `sys`): the host gets a `roster` of connected players when it joins and a `bye` when one leaves. Players get `{t:'host', on}` when the page that runs the game connects or drops. That replaces the timed heartbeats used on the public relays, so a quiet room sends nothing at all.
- **Staying in the free plan:**
  - The Hibernation API lets a room sleep between messages.
  - Keep-alive `ping`s are answered by Cloudflare itself (`setWebSocketAutoResponse`) without waking the room.
  - Game state stays in memory, so there are no storage writes per move.
  - A room's stored key is deleted after two weeks with no connections.
- **Limits:** messages over 256 KB are ignored. Each player can send at most 40 messages per 10 seconds.

**Free-plan budget:** about 100,000 requests a day (20 incoming WebSocket messages count as 1, outgoing ones are free) and 13,000 GB-seconds of room time a day. A room that's busy for a whole 40-minute game uses about 310 GB-seconds, so roughly 40 full games a day fit for free, whether a game has 10 players or 500. Idle rooms cost nothing. Past that, Cloudflare's paid Workers plan is $5 a month.

---

## Content: questions, auction and genres

All current content is Marvel, in the **game content** section:

- `R1`, `R2` and `R3` entries also need `o`, the wrong choices: 3 in rounds 1 and 3, and 5 in round 2. Pick ones that are clearly wrong, because the app accepts only one.
- `R1`: `{type, clue, a, y, nb?}`. `nb: 1` means the year is in the clue, so there's no year bonus.
- `R2`: `{a, c:[5 clues]}`, in `STAGES` order.
- `R3`: `{type, line, a, who, movie}`, where `type` is `Who said it?`, `Which movie?` or `Finish the line`. `b` holds the 3 wrong choices for its bonus pick.
- `BASE`: `[name, power, colorKey]`. `EXTRA` holds the heroes added for 5–6 solo players. `WILD`: `[name, power]`. `SYN`: `[heroA, heroB]` pairs.
- `COL`: color keys mapped to a label and one or two fills (two-color cards are split diagonally).

`GENRES` lists the genre tiles, each `{id, name, ready, col, blurb}`. Only `marvel` has `ready: true`. `genreOf()` returns the selected genre and falls back to Marvel. The genre currently only changes the label: the game always uses the Marvel constants above.

**To make a genre playable**, refactor the content into packs:

1. Move `R1`, `R2`, `R3`, `BASE`, `EXTRA`, `WILD`, `SYN` (and optionally round titles like "Hero Auction") into a pack object, e.g. `PACKS.marvel = { r1, r2, r3, base, extra, wild, syn, labels }`.
2. Point `ROUND[v].data`, `heroPool()`, `HERO` and `SYN` at `PACKS[S.genre]`, and rebuild `HERO` when the genre changes.
3. Add the new pack, then set `ready: true` on its `GENRES` entry.
4. Lock the genre once a game has started, or reset the auction when it changes.
5. Run `npm test`. The tests use Marvel names in `hidden-heroes.js`, so add the new pack's names if you test another genre.

Each pack needs: 10 movie clues, 8 characters × 5 clues, 10 lines, the wrong choices for all of them, 18+ auction heroes with colors and powers (23 for 6 solo players), a wild pool of about 9, and synergy pairs.

---

## Design system

- **Fonts:** Bangers for titles and big numbers, Archivo 400–900 for body (its `wdth` axis is used for the wide ONLINE title), and Permanent Marker for the LOCAL title. All come from Google Fonts.
- **Colors:** ground `#1e1442` with a halftone dot pattern, bar `#120c2c`, panels white with 3 px black borders and hard black offset shadows. Accents are red `#ff3b2f` and yellow `#ffd60a`, with green `#1fa857` for correct. Cobalt `#2647d6` is used for the poster, clue cards and the Online tile.
- **Team colors:** `#ff4d3d`, `#2f8bff`, `#25c06a`, `#ffb000`, `#c45cff`, `#13c2cf`.
- **Components:** `.panel`, `.btn` (with `.red`, `.yel`, `.grn`, `.ghost`, `.big`), `.chip` (team card), `.clk` (conic-gradient clock ring), `.burst`, `.cb` (card back), `.card` (3D flip card), `.mode` (home tiles), `.gt` (genre tiles), `.pill` (player action button), `.opts` and `.opt` (answer choices), `.flow` (what comes next, and when).
- **Responsive:** must work from 360 px phones up to 1920 px TVs with no sideways scroll. Motion is turned off under `prefers-reduced-motion`.
- **Naming:** class names are short, so check for collisions before adding one. `.pt` (setup poster text) once clashed with the player team picker, which is now `.ptm`, and `.sc` (demo slides) with the score on team cards, which is now `.csc`.

---

## Tests

Two ways to run the same games in headless Chromium:

- `npm test`: a static server (port 8080) and two local MQTT relays (ports 8888 and 8889), standing in for the public relays.
- `npm run test:cf`: local Cloudflare via `wrangler dev` (port 8787), running the real Worker and room server.

| Test | Covers |
|---|---|
| `platform.js` | Platform home shows 8 games (2 playable, 6 coming soon). Tapping a coming-soon card explains it. Both playable cards open their game, and `‹ Who What` comes back. The room-code box rejects short codes and sends valid ones to the right game by their first letter. No sideways scroll on a laptop or phone. |
| `autopilot.js` | With a fake clock and nobody touching anything, the game goes from the rules to the final screen, in order and in under an hour. Buzzing without answering costs 1 point. While paused, nothing changes. The old host buttons are gone. |
| `local-game.js` | Welcome screen → Local → buzz, wrong pick, lockout, right pick, bonus, time running out, the question ending when one choice is left, a double click that must not answer, round 2 scoring, a phone that buzzes and answers → solo with 6 players → 24-lot auction with a bidding war (spending guard caps the bid at 27) and unsold lots → full reveal → final screen, auction points match ranks, free heroes fill empty slots |
| `online-game.js` | The game connects through the expected transport. The person who started it plays on that screen, and a phone (iPhone 13 emulation) and a laptop player join by room code. The rules screen mirrors. The laptop buzzes with Space and picks wrong, the phone picks right and gets the bonus, and everyone sees the answer. Nobody can buzz for another team. All three score, bids come from each player's own screen, the auction finishes, and the final scores show on players' screens. |
| `hidden-heroes.js` | Records every message a player receives (and checks there were plenty), then checks that no hero name arrives during the auction, while squads are face down, or for teams not yet flipped |
| `solo.js` | The setup screen offers Solo and 2 to 4 teams. Solo players join by name, duplicate names get a number, a reload keeps the seat, late players join until the auction is dealt, removing one moves scores and whose turn it is with their players, the person at the game screen can take a seat, solo stops at 6, and an old 6-team save comes back with 4. On Cloudflare also: a device without a seat can't buzz or answer, and a lost player gets back in by name. |
| `math.js` | 600 sums and every worked step against JavaScript's own arithmetic. Players join from the home page and from Trivia Night's join box. A wrong answer sits out, the first right one scores, and a player who answers sooner wins even when their message arrives later. The host can play too. The answer isn't sent before the sum is over. Time running out, reloading a phone and the host, shared places, playing again and removing a player. On Cloudflare also: a device without a seat can't answer. |
| `regressions.js` | Fixed bugs that should stay fixed: Setup comes back to the same question, a reload in the middle of an answer doesn't stop the game, a save from the version with a host still opens, a new team count clears auction points, buzz keys never clash, tied bids don't raise the price, the phone bar shows coins and the clock, players are told when the game screen is gone, score cards stay compact, and the home screen never scrolls sideways from 320 to 1920 px |
| `room-server.js` (Cloudflare only) | A connection with a different host key is turned away with code 4003. Fake game state sent by a player never reaches other players. A flood of messages is cut off. The host sees a second connection join under its team and then leave. A player who reconnects after a quiet spell gets the current screen. |

Every test also fails on any page error. Each suite takes about 2 minutes. GitHub Actions runs both on every push and pull request.

Neither suite touches the real public relays or the real Cloudflare network. After the first deploy, open the live site on a laptop and one phone and check the phone connects. In Local mode it says "Connected". In Online mode it shows the game, with a yellow warning only if the connection drops.

---

## Deploying

**Cloudflare through GitHub (recommended)**

One-time setup:
1. **GitHub:** put this project in a GitHub repository, with the default branch `main`.
2. **Cloudflare account:** create a free one. Open **Workers & Pages** once, so your `workers.dev` subdomain gets set up.
3. **API token:** in the Cloudflare dashboard, create an API token from the **Edit Cloudflare Workers** template, and copy your **Account ID**.
4. **Secrets:** in the GitHub repository, go to **Settings → Secrets and variables → Actions** and add two repository secrets, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

After that, every push to `main` runs both test suites. If they pass, it deploys with `npx wrangler deploy` (see `.github/workflows/ci.yml`). The site goes live at `https://who-what.<your-subdomain>.workers.dev`. Until the secrets are added, the workflow still tests and just skips the deploy with a notice.

**Other ways to deploy**
- **Cloudflare's own GitHub connection:** connect the repository in Cloudflare (**Workers & Pages → Create → import a repository**) instead of adding secrets. It deploys every push, but without the test gate. Use one way or the other, not both.
- **From your computer:** run `npx wrangler login` once, then `npm run deploy`.
- **Custom domain:** add it to the Worker under **Settings → Domains & Routes** in the Cloudflare dashboard.

**Netlify (still works, with the public relays)**
Drag the **`site`** folder onto your site's **Deploys** page, or connect the repository (`netlify.toml` publishes `site`). Without the Worker, `/api/health` doesn't answer, so the games use the public relays. Mind the free plan's 300 monthly credits: a production deploy costs about 15 and each GB of traffic about 20, and the site pauses when they run out.

The site has no secrets. The only secret is the Cloudflare API token, kept in GitHub.

---

## Decisions made so far

- **No host in Trivia Night** (December 2026): the app runs the game and gives the points. Spoken answers needed a person to judge them, so teams now pick from choices. That also removed undo, score adjustments, the answer key and jumping between rounds. The answer clock went from 5 to 10 seconds, because reading the choices takes time.
- **A games platform:** the site is now "Who What", a grid of games in the same comic style. The trivia game is renamed "Trivia Night" and was the first playable game. Math Battle, added in December 2026, is the second. Six more are placeholder cards.
- **Online and Local modes in Trivia Night**, chosen from its welcome screen. Each mode's tile has Host and Join buttons, and either Join takes a room code. The mode of the game they join decides what players see.
- **Always open on the home screen**, with "Continue your game" when one is in progress.
- **Cloudflare is the production host:** static files, one Durable Object per room, and later D1 for leaderboards, all on the free plan, deployed from GitHub after tests pass.
- **Public MQTT relays as the fallback** wherever the room server isn't available, using two at once for resilience. A small built-in client is used instead of the full mqtt.js library, so there's nothing extra to load.
- **Online players see the full game**, mirrored from the real views, with hidden information stripped before it's sent.
- **Renames:** "Marvel Trivia Night" became "Who What" with a genre picker, and then Who What became the platform name with the game called "Trivia Night". Only Marvel content exists.
- **Solo or up to 4 teams:** the 5 and 6 team options were removed in December 2026 and Solo was added.
- **Auction defaults:** extras for 5–6 solo players (Ms. Marvel, Drax, Okoye, Winter Soldier, Shuri; pairs Captain America + Winter Soldier and Black Panther + Shuri), 5th = 1 point and 6th = 0, shared places on full ties.
- **Math Battle rewards the fastest player, not the fastest connection:** times come from each player's own screen, within limits. The game always makes new sums, so there is no question list to learn.
- **Text clue cards only:** no movie frames or images, for copyright reasons.

---

## Backend choice

Chosen: **Cloudflare** (see [Cloudflare: the room server](#cloudflare-the-room-server)). What was compared, for a target of 500 players connected at once:

| Option | Why it wasn't chosen |
|---|---|
| **Firebase** (Realtime Database) | Easiest setup, but the free plan stops at 100 simultaneous connections across all games |
| **Supabase** | 200 realtime connections on the free plan, and free projects pause after a week unused |
| **Ably / Pusher / HiveMQ Cloud** | Messaging only, with roughly 100–500 connection caps. Ably's 6 million monthly messages is about a dozen 500-player games. |
| **Self-run relay** (Render or Oracle free tiers) | Works, since the aedes broker in `dev/lib.js` runs almost unchanged, but you run and watch the server yourself. Render's free tier sleeps after 15 quiet minutes. |
| **Public MQTT relays** | Free with no account, but no guarantees and no privacy. Kept as the fallback. |

---

## Roadmap

1. **Deploy to Cloudflare** (see [Deploying](#deploying)), then check a real game with a laptop and a phone. The room server itself is built and tested locally.
2. **Fair buzzing:** the room server already stamps each message with its arrival time (`sat`). Next, players' taps get a shared clock, and the host waits about 250 ms after the first buzz to pick the earliest tap.
3. **Online leaderboard and history (Cloudflare D1):** save each finished game (date, teams, scores by round, winner). Add a season table, records and a public leaderboard page. Only room owners (the host key) can post results.
4. **Production extras:** Cloudflare Web Analytics, error reports (for example Sentry's free plan), an uptime check, and a custom domain.
5. **Genre packs:** refactor content into packs (see [Content](#content-questions-auction-and-genres)), then fill DC and Bollywood first.
6. **Questions on the server:** send each clue only when it's shown, so answers aren't in the page source.
7. **Player names and stats:** buzzes, correct answers, fastest buzz, an MVP on the final screen.
8. **Lighter player page:** a separate small `player.html` for weak mobile signal, and save the site on phones after the first visit.
9. **Question editor** for hosts, with import and export.
10. **Next games on the platform:** pick one of the placeholder cards and build it. Hero Auction is the quickest, since its logic already exists inside Trivia Night.

---

## Known limits and caveats

- **Math Battle is played on trust:** the room server stops players answering for each other, but nothing stops someone using a calculator. A tampered page could also claim a time up to 1.5 seconds faster than it was.
- **Public relays (fallback only):** no uptime guarantee, and anyone with the room code can read or fake game state there (which choice is right is only sent once the answer is shown). The Cloudflare room server fixes both, though anyone with a room code can still join as a player and see the game. Don't put private details in team names.
- **One device runs the game:** its state and its clocks live in the browser tab that started it. Keep that tab open and in front, because browsers slow down hidden tabs. If it closes, the game waits, and carries on when the same browser opens it again. Don't clear site data mid-game.
- **Guessing is possible:** with choices on screen, a team can guess. The 1-point cost and the lockout are what discourage it.
- **Network fairness in Trivia Night:** buzzes are credited by arrival time at the page that runs the game, so the person playing there has a small head start (see [Roadmap](#roadmap) item 2).
- **Six solo players:** with 6 players, an unsold wild card can leave one slot empty, because all 23 heroes are already dealt.
- **Questions in the source:** Trivia Night's answers are in the page source until content moves to a server. Math Battle makes its sums on the host's screen as the game starts.
- **claude.ai preview:** that copy can't reach any relay or room server, so phone buzzers and online play only work from the hosted site.
- **Fan project:** this is a fan-made game for private game nights, not affiliated with any studio or franchise.

---

## Conventions for changes

- **No build step:** plain JavaScript in one block. Keep it readable and don't minify.
- **State changes go through `commit()`** in Trivia Night and `change()` in Math Battle. Views are pure functions of `S` that return HTML strings.
- **No step may wait for a person** in Trivia Night. Add new steps to `beat()`, and run `autopilot.js`.
- **Escape everything:** any text from players, team names or the relay goes through `esc()`. Colors go through `safeC()`.
- **Host-only handlers check `PHONE`.** Player pages may set `S` to the mirrored state, so host click, key and input handlers must return early when `PHONE` is true.
- **New fields in player messages:** also add them in `worker/index.js`. The room server drops any field it doesn't know.
- **New player-facing data:** add it to `phoneState()` or `mirrorState()` (`gameState()` in Math Battle), never send hidden information, and validate it in `cleanMirror()` (`readState()`).
- **Run `npm test` after changes,** and add a test when you add a flow.
