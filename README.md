# Who What

A comic-book styled trivia party game for teams. Four rounds, buzzers, a mystery-card hero auction and a squad reveal. It runs as one web page with no build step and no server of its own.

- **Online mode:** everyone plays from their own phone or laptop, anywhere. Each player's screen shows the whole game plus their own buzz and bid button.
- **Local mode:** one big shared screen in the room. Teams buzz with their phones, keyboard keys, or by tapping their team on screen.
- **Genres:** Marvel is playable. DC, Bollywood, Anime and Sitcoms are placeholders marked "Coming soon".

Status as of December 2026: both modes work end to end against local stand-in relays (see [Tests](#tests)). The real public relays have not yet been tested from the live Netlify site.

---

## Contents

- [Quick start](#quick-start)
- [Project layout](#project-layout)
- [How the game plays](#how-the-game-plays)
- [How the code is organized](#how-the-code-is-organized)
- [State](#state)
- [Networking: phones and online play](#networking-phones-and-online-play)
- [Content: questions, auction and genres](#content-questions-auction-and-genres)
- [Design system](#design-system)
- [Tests](#tests)
- [Deploying](#deploying)
- [Decisions made so far](#decisions-made-so-far)
- [Open decision: the backend](#open-decision-the-backend)
- [Roadmap](#roadmap)
- [Known limits and caveats](#known-limits-and-caveats)
- [Conventions for changes](#conventions-for-changes)

---

## Quick start

You need Node.js 18 or newer.

```bash
cd dev
```

```bash
npm install
```

```bash
npx playwright install chromium
```

```bash
npm run dev
```

`npm run dev` serves the `site` folder at http://localhost:8080 and starts two local relays. It prints two links:

- **Host screen:** `http://localhost:8080/?broker=ws%3A%2F%2Flocalhost%3A8888%2Cws%3A%2F%2Flocalhost%3A8889`
- **Player page:** the same with `?join&broker=…`

Open the player link in another tab or window to act as a phone. The `broker` parameter points the page at the local relays. Without it, the page uses the real public relays.

To run the automated games:

```bash
npm test
```

There is no build step. Edit `site/index.html` and reload the page.

---

## Project layout

```
who-what/
├── README.md          this file
├── CLAUDE.md          pointer for Claude Code
├── netlify.toml       tells a Git-connected Netlify site to publish /site
├── site/              everything the website serves (deploy this folder)
│   ├── index.html     the whole app: markup, styles and script
│   └── qrcode.js      QR code generator (qrcode-generator 1.4.4, MIT, vendored)
└── dev/               local tools, never deployed
    ├── package.json
    ├── lib.js         static server for ../site + local MQTT relays (aedes)
    ├── dev.js         npm run dev
    ├── run-tests.js   npm test
    └── tests/
        ├── util.js
        ├── local-game.js
        ├── online-game.js
        ├── hidden-heroes.js
        └── regressions.js
```

---

## How the game plays

About 75 minutes, for 2 to 6 teams (4 works best). The highest combined score across all four rounds wins.

**Buzzer rules for rounds 1 to 3**
- The first team to buzz gets 5 seconds to answer.
- A right answer earns that question's points.
- A wrong answer costs 1 point and locks that team out of the question. Everyone else can buzz again.
- If nobody gets it within 20 seconds, the answer is shown and nobody scores.

| Round | What happens | Points |
|---|---|---|
| 1. Guess the Movie | 10 clues: emoji, 3-word plot, or place and year | 3, plus 1 for the release year (no bonus when the year is in the clue) |
| 2. Guess the Character | 8 characters, 5 clue cards each: weapon, home, team, signature trait, actor's first name. Each card has its own 15-second clock. | 5, 4, 3, 2 or 1, depending on how many clues were showing. A wrong buzz locks the team out for the rest of that character. |
| 3. Guess the Dialogue | 10 lines: who said it, which movie, or finish the line | 2, plus 1 for both speaker and movie |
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
- **5–6 teams:** these add five more heroes, plus two synergy pairs that only apply when those heroes are in play.
- **Lower places:** 5th place gets 1 point and 6th gets 0.

The host's keyboard: Space starts or pauses, Enter marks correct, Backspace marks wrong, → moves on, Ctrl+Z undoes. In Local mode, team buzz keys default to Q, P, Z, M, G and J.

---

## How the code is organized

Everything is in `site/index.html`, in this order:

1. `<style>`: all CSS, written as flat rules. See [Design system](#design-system).
2. Static markup: top bar (`#top`, `#nav`, tools), `#stage` (views render here), `#board` (team chips), `#modal`, `#toast`.
3. `<script src="qrcode.js">`
4. One `<script>` wrapped in `{ … }`, with these sections (search for the `/* ---------- name ---------- */` comments):

| Section | What's in it |
|---|---|
| game content | `R1`, `R2`, `R3` questions, `STAGES`, `ROUND` config, auction data (`COL`, `BASE`, `EXTRA`, `WILD`, `SYN`, `APTS`), `GENRES`, `HERO` lookup, team defaults, `PLAN` (running order) |
| helpers | `$`, `esc` (HTML-escape), `shuffle`, `bgOf` (card color fill), `btn()`, `burst()` (comic starburst SVG) |
| state | `S` (the game), `fresh()`, `save()`/`load()` (localStorage), `commit(fn)` (snapshot for undo, mutate, save, render), `undo()` |
| clocks | `C.main` and `C.ans`, with `cStart`, `cPause`, `cResume`, `cStop`, and `paintClocks()` on a 100 ms interval. They live outside `S`, so undo stops them. |
| sound | Web Audio tones in `SFX` (buzz, right, wrong, tick, gavel, fanfare…) |
| phones: MQTT client | `mqttClient()`, a minimal MQTT 3.1.1-over-WebSocket client, and `relay()`, which connects to two brokers at once and drops duplicates |
| phones: big screen side | `netStart`/`netStop`, `bcast()` (publish state), `hostMsg()` (handle buzz, bid, hi), `phoneState()`, `mirrorState()`, the join panel and QR code |
| phones: player side | `phoneBoot`, `phoneJoin`, `phoneRender` (compact buzzer for Local), `phInfo` (button state), `cleanMirror` + `mirrorRender` (full game view for Online), player key and tap handlers |
| small UI | `toast`, `modal`, `ask` (confirm dialog), `confetti` |
| navigation | `go(view)`, `openKey()` |
| rounds 1–3 | `qBegin`, `qStart`, `buzz`, `judge`, `qReveal`, `qBonus`, `qNext`, `stageUp`/`nextClue` (round 2) |
| auction | `auDeal`, `auOpen`, `auBid`, `auUnbid`, `auClose`, `auNext` |
| reveal | `buildReveal` (random fills, wild draw and synergies are decided up front), `rvNext` (step machine), `award`, `drawAnim` |
| views | one function per view, returning an HTML string: `homeView`, `setupView`, `rulesView`, `qView`, `breakView`, `auView`, `rvView`, `finalView`, `keyView`, plus the home-screen art (`globeSvg`, `personF`, `personB`, `demoSlides`) and the `VIEWS` map |
| render | `board()` and `render()`, which redraws `#stage` and `#board` and calls `bcast()` |
| actions | the `A` map of click actions (`data-a="…"` on buttons), `primary()` (Space), `arrowNext()`, and keyboard and input handlers |
| boot | starts in player mode if the URL has `?room=` or `?join`. Otherwise it loads the saved game and always opens on the home screen, with a Continue button when a game is in progress. |

**Views:** `home`, `setup`, `rules`, `r1`, `r2`, `r3`, `break`, `r4`, `reveal`, `final`, `key` (answer key, behind a warning).

**Player pages:** `?room=ABCD` joins that room, and `?join` shows a room-code form. The host page builds the join link and QR code from its own address.

---

## State

`S` is plain JSON, saved to localStorage under `marvel-trivia-night-v1` after every change. The key predates the rename and is kept so saved games still load.

```js
S = {
  v: 1, view, prev, resume,            // resume: view to go back to from home
  mode: 'local' | 'online', genre: 'marvel',
  n,                                   // number of teams in play (2–6)
  teams: [ { name, color, key, s: { r1, r2, r3, r4, adj } } × 6 ],   // only the first n are used
  set: { q, a, stage, bid, coins },    // clock seconds and auction coins
  room, phones,                        // 4-letter room code; phone buzzers on or off
  q: { r1, r2, r3: { i, ph, buzz, locked:[], win, got, bonus, st, timeout } },
     // ph: intro → ready → open ⇄ buzz → done … → end ; st = round 2 clue stage 1–5
  au: { lots:[{h}|{w:1}], i, ph, bids:[{t,a}], coins:[], own:[[lotIndex]], res:[{t,p}|null] } | null,
     // ph: ready → open → sold | unsold … → done
  rv: { sq:[[{h,free}|{w:1}]], st, flipped, wild, wo, syn:[{t,a,b}], shown, drawn, ranks } | null
     // st: squads → fill → flip → wild → syn → rank
}
```

- **Changing state:** every change goes through `commit(() => { … })`. That keeps undo (up to 80 steps), saving and rendering in one place.
- **Undo covers game actions only.** The room code, phones setting, clock settings, team names and keys are saved directly, and `undo()` keeps their current values.
- **Team count:** changing it resets the auction and clears every team's `r4` points.
- **Buzz keys:** `fixKeys()` keeps all six keys different, including those of teams not in play yet.
- **Clocks:** these are deliberately not in `S`.
- **claude.ai preview:** `window.claude.hot` is only used by that copy, to keep state across republishes. It does nothing on Netlify.

---

## Networking: phones and online play

Netlify only serves files, so the page talks through **free public MQTT relays**, with no account needed:

```js
BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt']
```

**How messages flow**
- **Both relays at once:** every client connects to both and publishes to both. Each message carries a random `id`, and the receiver drops the second copy. If one relay is down, the game keeps working. This failover was tested by killing and restarting relays mid-game.
- **Override:** `?broker=url1,url2` replaces the list, which is how the local relays are used.
- **Topics:** `mtn-trivia/v1/<ROOM>/host` (TV → players, retained so a new phone gets the latest state at once) and `mtn-trivia/v1/<ROOM>/in` (players → TV).

| Message | Direction | Fields |
|---|---|---|
| `state` | host → players | `ts` (increasing; players ignore older ones), `v` (view), `n`, `teams:[{n,c,s}]`, `mode`, `clk`/`aclk` (clock snapshot), `q` (round info, clue once shown, answer once done), `au` (current lot color, top bid, coins, squad colors), and in Online mode `full` (see below) |
| `hi` | player → host | `dev` (device id), `team`, `need` (1 asks the host to resend state) |
| `buzz` | player → host | `dev`, `team`, `k` (`r1:3` style key of the question the player saw) |
| `bid` | player → host | `dev`, `team`, `k` (`r4:5` style lot key), `a` (the amount on the player's button) |

- **Stale actions:** the host ignores a buzz or bid whose `k` doesn't match the current question or lot, so a late message can't land on the next one. It also ignores a bid whose `a` is no longer the next price, so when two teams tap at once, the slower one sees the new price instead of paying more than it agreed to.
- **Heartbeats:** the host republishes every 10 seconds. Players say hi every 15 seconds. A phone counts as joined if it was heard from in the last 45 seconds. A player page that hears nothing from the host for 25 seconds says so.

**Local and Online player screens**
- **Local:** the player page shows a compact buzzer, built from `state.q` and `state.au`.
- **Online:** the host also sends `full`, from `mirrorState()`: a cut-down copy of `S`. The player page checks and rebuilds it with `cleanMirror()`, then renders the host's own view functions read-only, with host buttons hidden, plus a sticky action bar. The bar always shows the clock, and in the auction it shows every team's coins, your squad and your highest possible bid.

**Privacy and safety**
- **Hidden heroes:** `mirrorState()` sends lots as colors only, `{c}`. Reveal cards include a hero name only once that team is flipped, and the wild hero only once drawn. Players never receive a hero before it's shown, and the `hidden-heroes` test checks this.
- **Untrusted input:** anyone with the room code can publish to the room, so everything from the relay is treated as untrusted. Text goes through `esc()`, colors through `safeC()`, numbers are coerced, and `cleanMirror()` rebuilds the mirrored state field by field.
- **Questions in the source:** the questions and answers are in the page itself, so a determined player could read them. Moving content onto a server fixes this (see [Roadmap](#roadmap)).

**Other limits**
- **Fairness:** a buzz is credited when it reaches the TV. A near-tie goes to the faster connection.
- **Blocked networks:** some strict networks, like offices and hotels, block ports 8084 and 8884. Keyboard keys and taps still work there.

---

## Content: questions, auction and genres

All current content is Marvel, in the **game content** section:

- `R1`: `{type, clue, a, y, nb?}`. `nb: 1` means the year is in the clue, so there's no year bonus.
- `R2`: `{a, c:[5 clues]}`, in `STAGES` order.
- `R3`: `{type, line, a, who, movie}`, where `type` is `Who said it?`, `Which movie?` or `Finish the line`.
- `BASE`: `[name, power, colorKey]`. `EXTRA` holds the heroes added for 5–6 teams. `WILD`: `[name, power]`. `SYN`: `[heroA, heroB]` pairs.
- `COL`: color keys mapped to a label and one or two fills (two-color cards are split diagonally).

`GENRES` lists the genre tiles, each `{id, name, ready, col, blurb}`. Only `marvel` has `ready: true`. `genreOf()` returns the selected genre and falls back to Marvel. The genre currently only changes the label: the game always uses the Marvel constants above.

**To make a genre playable**, refactor the content into packs:

1. Move `R1`, `R2`, `R3`, `BASE`, `EXTRA`, `WILD`, `SYN` (and optionally round titles like "Hero Auction") into a pack object, e.g. `PACKS.marvel = { r1, r2, r3, base, extra, wild, syn, labels }`.
2. Point `ROUND[v].data`, `heroPool()`, `HERO`, `SYN`, `keyText()` and `keyView()` at `PACKS[S.genre]`, and rebuild `HERO` when the genre changes.
3. Add the new pack, then set `ready: true` on its `GENRES` entry.
4. Lock the genre once a game has started, or reset the auction when it changes.
5. Run `npm test`. The tests use Marvel names in `hidden-heroes.js`, so add the new pack's names if you test another genre.

Each pack needs: 10 movie clues, 8 characters × 5 clues, 10 lines, 18+ auction heroes with colors and powers (23 for 6 teams), a wild pool of about 9, and synergy pairs.

---

## Design system

- **Fonts:** Bangers for titles and big numbers, Archivo 400–900 for body (its `wdth` axis is used for the wide ONLINE title), and Permanent Marker for the LOCAL title. All come from Google Fonts.
- **Colors:** ground `#1e1442` with a halftone dot pattern, bar `#120c2c`, panels white with 3 px black borders and hard black offset shadows. Accents are red `#ff3b2f` and yellow `#ffd60a`, with green `#1fa857` for correct. Cobalt `#2647d6` is used for the poster, clue cards and the Online tile.
- **Team colors:** `#ff4d3d`, `#2f8bff`, `#25c06a`, `#ffb000`, `#c45cff`, `#13c2cf`.
- **Components:** `.panel`, `.btn` (with `.red`, `.yel`, `.grn`, `.ghost`, `.big`), `.chip` (team card), `.clk` (conic-gradient clock ring), `.burst`, `.cb` (card back), `.card` (3D flip card), `.mode` (home tiles), `.gt` (genre tiles), `.pill` (player action button).
- **Responsive:** must work from 360 px phones up to 1920 px TVs with no sideways scroll. Motion is turned off under `prefers-reduced-motion`.
- **Naming:** class names are short, so check for collisions before adding one. `.pt` (setup poster text) once clashed with the player team picker, which is now `.ptm`.

---

## Tests

`cd dev && npm test` starts the static server (port 8080) and two local relays (ports 8888 and 8889), then plays games in headless Chromium:

| Test | Covers |
|---|---|
| `local-game.js` | Welcome screen → Local → buzz, wrong answer, lockout, correct answer, undo → 6 teams → 24-lot auction with a bidding war (spending guard caps the bid at 27) and unsold lots → full reveal → final screen, auction points match ranks, free heroes fill empty slots |
| `online-game.js` | Host → Online. A phone (iPhone 13 emulation) and a laptop player join by room code and pick teams. The rules screen mirrors. The laptop buzzes with Space, the phone sees who buzzed and then the answer. Both bid from their screens, the auction finishes, and the final scores show on players' screens. |
| `hidden-heroes.js` | Records every message a player receives and checks that no hero name arrives during the auction, while squads are face down, or for teams not yet flipped |
| `regressions.js` | Fixed bugs that should stay fixed: undo keeps the setup, a new team count clears auction points, buzz keys never clash, tied bids don't raise the price, the phone bar shows coins and the clock, players are told when the host is gone, and the home screen never scrolls sideways from 320 to 1920 px |

Every test also fails on any page error. Runs take about 2 minutes in all.

These tests use the local relays, not the public ones. Before a real game night, open the Netlify site on a laptop and one phone and check the phone connects. In Local mode it says "Connected". In Online mode it shows the game, with a yellow warning only if the connection drops.

---

## Deploying

**Netlify drag-and-drop (current method)**
1. Open your site on app.netlify.com and go to **Deploys**.
2. Drag the **`site`** folder (not the whole project) onto the page.

**Netlify connected to Git (optional)**
Push this project to GitHub and connect it in Netlify. `netlify.toml` already sets the publish directory to `site` with no build command, so every push deploys.

The site has no secrets. The relay addresses are public.

---

## Decisions made so far

- **Online and Local modes on one site**, chosen from a welcome screen. Each mode's tile has Host and Join buttons, and either Join takes a room code. The host's mode decides what players see.
- **Always open on the home screen**, with "Continue your game" when one is in progress.
- **Public MQTT relays for now**, using two at once for resilience. No account needed. A small built-in client is used instead of the full mqtt.js library, so there's nothing extra to load.
- **Online players see the full game**, mirrored from the host's real views, with hidden information stripped before it's sent.
- **Rename:** "Marvel Trivia Night" became "Who What", with a genre picker. Only Marvel content exists.
- **Auction defaults:** 5–6 team extras (Ms. Marvel, Drax, Okoye, Winter Soldier, Shuri; pairs Captain America + Winter Soldier and Black Panther + Shuri), 5th = 1 point and 6th = 0, shared places on full ties.
- **Text clue cards only:** no movie frames or images, for copyright reasons.

---

## Open decision: the backend

Needed for private, reliable messaging, online leaderboards and keeping questions off the client.

| Option | Free plan | Catch |
|---|---|---|
| **Cloudflare** (Workers + Durable Objects + D1) | About 100,000 requests a day, never pauses, one Durable Object per game room (ordered, fair buzzes), D1 for leaderboards, hosts the site too | Code deploys through GitHub or the Wrangler CLI |
| **Firebase** (Realtime Database) | Easiest setup (paste a config), never pauses, server timestamps for fair buzzing | Hard cap of 100 simultaneous connections across all games |
| **Supabase** | SQL database | Free projects pause after a week of inactivity |
| Others considered | Ably or Pusher (messages only, 100–200 connections), PocketBase on a free VM (self-managed), Google Sheets + Apps Script (leaderboard only) | See the trade-offs above |

**Recommendation:** Cloudflare for free scaling (many rooms at once, no connection cap), or Firebase for the quickest path if games stay small. The networking code is isolated behind `relay()`, `bcast()`, `hostMsg()` and the player handlers, so swapping the transport doesn't touch game logic.

---

## Roadmap

1. **Pick and build the backend** (above): a private relay, rooms, server timestamps.
2. **Fair buzzing:** each player stamps the tap time against a shared clock. The host waits about 250 ms after the first buzz and picks the earliest tap.
3. **Online leaderboard and history:** save each finished game (date, teams, scores by round, winner). Add a season table, records and a public leaderboard page. The host posts results with a PIN.
4. **Genre packs:** refactor content into packs (see [Content](#content-questions-auction-and-genres)), then fill DC and Bollywood first.
5. **Questions on the server:** send each clue only when it's shown, so answers aren't in the page source.
6. **Player names and stats:** buzzes, correct answers, fastest buzz, an MVP on the final screen.
7. **Lighter player page:** a separate small `player.html` for weak mobile signal, and save the site on phones after the first visit.
8. **Question editor** for hosts, with import and export.

---

## Known limits and caveats

- **Public relays:** no uptime guarantee, and anyone with the room code can read the game state (never the answer key). Don't put private details in team names.
- **One host device:** game state lives in that browser's localStorage. Use the same laptop and browser all night, and don't clear site data mid-game.
- **Network fairness:** buzzes are credited by arrival time (see [Roadmap](#roadmap) item 2).
- **Six teams:** with 6 teams, an unsold wild card can leave one slot empty, because all 23 heroes are already dealt.
- **Questions in the source:** answers are in the page source until content moves to a server.
- **claude.ai preview:** that copy can't make relay connections, so phone buzzers and online play only work from the hosted site.
- **Fan project:** this is a fan-made game for private game nights, not affiliated with any studio or franchise.

---

## Conventions for changes

- **No build step:** plain JavaScript in one block. Keep it readable and don't minify.
- **State changes go through `commit()`.** Views are pure functions of `S` that return HTML strings.
- **Escape everything:** any text from players, team names or the relay goes through `esc()`. Colors go through `safeC()`.
- **Host-only handlers check `PHONE`.** Player pages may set `S` to the mirrored state, so host click, key and input handlers must return early when `PHONE` is true.
- **New player-facing data:** add it to `phoneState()` or `mirrorState()`, never send hidden information, and validate it in `cleanMirror()`.
- **Run `npm test` after changes,** and add a test when you add a flow.
