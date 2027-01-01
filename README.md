# Who What

A comic-book styled site of party games for game night. The home page is a grid of game cards. Each game lives in its own folder as plain web pages, with no build step. On Cloudflare, a small Worker adds one private room server per game. For people on one Wi-Fi, a small server on your own computer does the same (`npm run lan`). Anywhere else, the games fall back to free public relays.

**Games**
- **Cinephile** (playable): a movie quiz with buzzers. Whoever starts a game picks what to guess, the movie, the star, the dialogue or any mix of them, and then a genre: Marvel, DC, Bollywood, Hollywood, Anime or Sitcoms. For 2 to 4 teams, or solo with 2 to 6 players, where each player is their own team.
- **Math Battle** (playable): everyone gets the same BODMAS sum, and the fastest correct answer wins the point. 1 to 12 players, or up to 6 around one screen.
- **Fact or Fake** (playable): everyone sees the same claim and picks Fact or Fake. The simple, fun ones are worth 1 point. The hard ones come from the Scientist, the Expert, the Critic, the Historian and the Explorer, and are worth 2. 1 to 12 players, or up to 6 around one screen.
- **Who Da Contri?** (playable): three pictures from one country, a famous person, a food and a famous thing. At first only the person is clear. Right on the person alone is worth 3 points, with the food 2, with all three 1, and a wrong pick costs 1. 1 to 12 players, or up to 6 around one screen.
- **IPL HAWA** (playable): guess the cricketer from three clues in words, his IPL teams, what he does and what he is famous for, or from his photo: only his eyes, then his lips, then his whole face. They come one by one, for 3, 2 and 1 points, and a wrong pick costs 1. 1 to 12 players, or up to 6 around one screen. A game by fans, not connected to the IPL, any team or any player.
- **Coming soon** (placeholder cards only): Emoji Charades, Sketch Panic, Map Dash and Hum It.

**Every game can be played three ways**
- **Online:** everyone on their own phone or laptop, from anywhere.
- **Local, own devices:** the same, for people on one Wi-Fi. With `npm run lan` it doesn't even need the internet.
- **Local, one screen:** everyone around one shared screen.

Nobody has to host: the app runs the game, checks the answers and keeps score.

Status as of January 2027: every playable game works end to end in all three ways, tested against local Cloudflare running the real room server, against the same-Wi-Fi server, and against local stand-in relays (see [Tests](#tests)). The site is deployed on Cloudflare (see [Deploying](#deploying)).

---

## Contents

- [Quick start](#quick-start)
- [Project layout](#project-layout)
- [How every game goes](#how-every-game-goes)
- [Playing on the same Wi-Fi](#playing-on-the-same-wi-fi)
- [The platform page and adding a game](#the-platform-page-and-adding-a-game)
- [Cinephile: how it plays](#cinephile-how-it-plays)
- [The quick games](#the-quick-games)
- [Math Battle](#math-battle)
- [Fact or Fake](#fact-or-fake)
- [Who Da Contri?](#who-da-contri)
- [IPL HAWA](#ipl-hawa)
- [How the code is organized](#how-the-code-is-organized)
- [State](#state)
- [Networking: phones and online play](#networking-phones-and-online-play)
- [Cloudflare: the room server](#cloudflare-the-room-server)
- [Content: questions and genres](#content-questions-and-genres)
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

Then pick how to run it. To play with people on your Wi-Fi:

```bash
npm run lan
```

It prints the address to open on this computer, http://localhost:4263, and the one for everyone else's phone. See [Playing on the same Wi-Fi](#playing-on-the-same-wi-fi). To work on the site:

```bash
npm run cf:dev
```

`npm run cf:dev` runs local Cloudflare (Wrangler) at http://localhost:8787. That's the site plus the real room server, exactly as deployed. Open http://localhost:8787/cinephile/ to start a game, and the same address with `?join` in another window as a player.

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

```bash
npm run test:lan
```

`npm test` plays them over the local relays, `npm run test:cf` over local Cloudflare, and `npm run test:lan` over the same-Wi-Fi server.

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
│   ├── index.js         the Worker: /api/health and the Room Durable Object
│   └── room.mjs         the rules of a room, used by the Worker and by the same-Wi-Fi server
├── lan/
│   ├── start.mjs        npm run lan: starts the server and says what to do next
│   ├── server.mjs       the same-Wi-Fi server: the pages in site/ and the rooms
│   └── address.mjs      which of this computer's addresses phones can use
├── .github/workflows/
│   └── ci.yml           tests on every push and pull request, deploy to Cloudflare from main
├── netlify.toml         only used if the project is connected to Netlify instead
├── site/                everything the website serves
│   ├── index.html       platform home: logo, room-code box, grid of game cards
│   ├── shared.css       the look every game shares, with the welcome screen, the setup poster and the final scores
│   ├── shared.js        the code every game shares: helpers, sound, room codes, networking, and the screens from the welcome to the final scores
│   ├── quick.css        the look the quick games share
│   ├── quick.js         the engine of the quick games: setup, players, clock, rounds, scores and player screens
│   ├── fonts/           the fonts, so the site doesn't need the internet for them
│   ├── qrcode.js        QR code generator (qrcode-generator 1.4.4, MIT, vendored)
│   ├── cinephile/
│   │   ├── index.html   Cinephile: markup, styles, pictures and script
│   │   └── questions.js the genres with their questions, and how a game picks them
│   ├── trivia/
│   │   └── index.html   the old address of Cinephile, which sends everyone on
│   ├── math/
│   │   ├── index.html   Math Battle: markup, styles and script
│   │   └── questions.js the sums: patterns, answers and worked steps
│   ├── fact/
│   │   ├── index.html   Fact or Fake: markup, styles, faces and script
│   │   └── questions.js the statements, and how a game picks them
│   ├── contri/
│   │   ├── index.html   Who Da Contri?: markup, styles, drawings and script
│   │   ├── questions.js the countries, their pictures, and how a game picks them
│   │   ├── img/         the photos (made by npm run photos)
│   │   ├── photos.js    which photo is which, and the squares for hidden ones (made by npm run photos)
│   │   └── credits.html who took the photos (made by npm run photos)
│   └── hawa/
│       ├── index.html   IPL HAWA: markup, styles, drawings and script
│       ├── questions.js the cricketers, their teams, and how a game picks them
│       ├── img/         the cricketers' photos, in three parts each (made by npm run photos)
│       ├── photos.js    which parts are whose, and where each photo is from (made by npm run photos)
│       └── credits.html where the photos are from (made by npm run photos)
└── dev/                 local tools, never deployed
    ├── lib.js           static server for site/ + local MQTT relays (aedes)
    ├── dev.js           npm run dev
    ├── run-tests.js     npm test / npm run test:cf / npm run test:lan
    ├── photos.mjs       npm run photos: gets the photos for Who Da Contri? and IPL HAWA
    ├── photos.json      what it got for Who Da Contri?, with licenses (made by npm run photos)
    ├── faces.js         IPL HAWA: where each cricketer's photo is from, and where to cut it
    ├── faces.json       what it got for IPL HAWA, with licenses (made by npm run photos)
    └── tests/
        ├── util.js
        ├── platform.js
        ├── flow.js
        ├── cinephile-questions.js
        ├── cinephile-setup.js
        ├── autopilot.js
        ├── local-game.js
        ├── online-game.js
        ├── no-spoilers.js
        ├── solo.js
        ├── math.js
        ├── math-one-screen.js
        ├── fact.js
        ├── fact-one-screen.js
        ├── contri.js
        ├── contri-one-screen.js
        ├── hawa.js
        ├── hawa-one-screen.js
        ├── wifi.js
        ├── regressions.js
        ├── room-rules.js    the two room servers only
        ├── room-server.js   the two room servers only
        └── lan-server.js    the same-Wi-Fi server only
```

---

## How every game goes

Every playable game goes through the same screens, so someone who has played one knows how the next one works:

1. **Who What** (`site/index.html`): pick a game, or join someone's room with its code or link.
2. **The welcome screen:** the game in moving pictures, next to two tiles.
   - **Online:** **Start**, or **Join** with a room code.
   - **Local:** **One screen** or **Own devices**, or **Join** with a room code.
3. **The setup screen:** a poster of the game with a badge that says which way was picked (**Change** goes back), then inviting players or typing names, settings, and how it plays. Cinephile asks two things before that, what to guess and the genre, and the poster gets a badge for each. The **Start the game** button stays in sight at the bottom and says who has joined. When everyone uses their own device, it waits for the first player.
4. **The game:** the top bar has **Pause**, and **Invite** with the room code for people who come late. While it's paused, a yellow bar has **Resume** and **End game**.
5. **The final scores:** who won, then **Play again** with the same players and settings, or **Change players or settings**.

**Leaving asks first.** While people play, or wait for the game to start, every way out asks before anyone leaves by accident. **‹ Who What** and the browser's Back button (or swiping back) open a "Leave?" dialog, on the game screen and on a player's page, and its main button is **Stay**. During a game the game's name asks too. Closing and reloading the tab get the browser's own question, because browsers don't allow another one there. Safari on an iPhone doesn't show that one. Nobody is asked on the welcome screen or at the final scores, where there is nothing to interrupt.

**Leaving never ends a game.** A game always opens on its welcome screen, with **Continue your game** on top when one is in progress. Clicking the game's name or **‹ Who What**, the browser's Back button, reloading and closing the tab only pause it. When everyone is on their own device and the game screen has no connection, the game pauses after 3 seconds, and goes on by itself 3 seconds after the connection is back. **Resume** goes on without it.

**One tab at a time runs a game.** When the same game is opened in a second tab, that tab says so and offers to take over. Otherwise both would send players their own version of it. A first tab where nothing is going on gives way by itself, and a tab that had to wait goes on by itself once the other one is closed.

**Players' pages** say the same things at the same moments in every game: which room they are in (also in the title of the tab), that they are waiting for the start, that the game is paused, that the connection is lost, and that another game may follow. Someone who opens a join link goes straight to typing a name or picking a team. When no game answers to a code, the page says so and asks for it again.

**Three ways to play, two kinds of game.** `S.mode` is `online`, `wifi` (own devices) or `local` (one screen). `own()` is true for the first two, which play the same way: they only differ in what the invite says. So a game needs a way to play on everyone's own device and one around a single screen, and never has to know about Wi-Fi.

**Where it is in the code** (`site/shared.js`)

| | |
|---|---|
| `welcome({slides, online, resume, over})` | The welcome screen. `slides` are the moving pictures: `[title, sentence, html]`. They must also make sense standing still, for people who turn motion off, and get smaller with their frame (`.sc`), in a short window and on a phone. In CSS, `cqh` is 1% of its height and `cqw` 1% of its width. |
| `poster(mode, title, text, art, picked)` | The poster, with the badge and **Change**. `picked` adds a badge for everything else that was chosen on the way |
| `joinBox({room, near, …})`, `openInvite()` | QR code, room code, link and connection, on the setup screen and behind **Invite**. `near` says the players are in the same room, so it shows the short address they can type. |
| `mePanel()`, `meForm()` | "Are you playing too?", for the person at the game screen |
| `goBar(who, noun, going, left)`, `freshBar(html)` | The bar with the Start button and the names of who is in. When a game is under way, it has **Continue the game** and **End game** instead. `who` is only the players who are connected right now, and `left` says that others were here before. `freshBar()` puts a new one in its place when somebody comes or goes. |
| `topBar()`, `pausedBar()`, `askEnd()` | **Pause** and **Invite** in the top bar, the yellow bar, and the question before a game ends |
| `waitOut(playing, paused, flip)` | Pauses the game while the page has no connection. Call what it returns with every change of the connection. |
| `exitGuard(kind)`, `askExit(fn)` | Ask before someone leaves. A game calls `exitGuard()` once, with a function that says who would leave: `runs`, `one`, `waits`, `player`, or an empty string when nothing would be interrupted. What the dialog says for each is in `EXIT`. `askExit(fn)` asks and then does `fn`, or does it right away when there is nothing to ask. |
| `winPanel()`, `againBar()` | The final scores: who won, and the two buttons |
| `playerTitle()`, `roomForm()`, `WAITING`, `HELD`, `LOST`, `AWAY`, `NEXTGAME` | What players' pages say |
| `takeCharge(game, letGo, idle)` | What the page that runs a game starts with: it finds out how to reach players, and makes sure that no other tab runs the game. `letGo` lets go of the game when another tab takes over, and `idle` says whether nothing is going on in this one |
| `FLOW` | What the buttons of the welcome and setup screens do. A game adds them to its own actions, and brings `mode` (a way was picked), `home`, `start`, `resume`, `hold` (pause), `end`, `again` and `change`. |

The top bar on a game's page needs the buttons `#b-hold` (Pause), `#b-ph` (Invite) and `#b-snd` (Sound). `--own` and `--dots` in the game's own `<style>` set its color.

`shared.js` also looks after the keyboard on every game's page: a button that was clicked doesn't keep it, so Space and Enter still go to the game, and typing a letter doesn't open Firefox's search bar. Buttons where speed counts (buzz, an answer, the number pad) work on `pointerdown`. Their `click` only counts when `onlyClick(e)` says that nothing else came with it, as from the keyboard or an aid for people who can't tap, so no press counts twice. When a press takes its own button off the screen, as Go does, the click that follows is dropped instead of pressing the button that has taken its place. And presses that quickly follow each other at one spot are a row, such as a double tap: all of them were meant for what was there when the first one came. So when a tap brings up a question, such as "Start a new game?", the rest of its row can't answer it. And when a tap closes a dialog, the rest of its row can't press what was under it.

---

## Playing on the same Wi-Fi

**Local → Own devices** is an online game for people in one room: everyone scans the QR code with a phone, or types the short address and the room code. All they need is to be on the same Wi-Fi as the computer that runs the game.

**Start it with `npm run lan`.** That runs one small server on your computer (`lan/server.mjs`) that does everything Cloudflare does for the online version: it serves the pages and runs the rooms. Nothing goes over the internet, so it also works where there is none, like a cabin or a phone's hotspot.

1. In a terminal in the project folder, run `npm run lan`, and leave that window open.
2. On this computer, open the address it prints, http://localhost:4263. (4263 spells GAME on a phone's number pad. If that port is taken, it uses the next one.)
3. Pick a game, then **Local**, then **Own devices**. Everyone scans the code.

**What the page has to find out.** A page at `localhost` can't tell phones to open `localhost`, because that would be the phone itself. It needs the computer's address on the Wi-Fi, such as `192.168.1.20`:
- **The same-Wi-Fi server tells it.** `/api/health` lists this computer's addresses, best guess first. `lan/address.mjs` puts Wi-Fi before a cable, and leaves out the ones that Docker, virtual machines and VPNs make up. Only a page on the same computer gets the list.
- **VS Code's Live Server and other local servers can't.** If `npm run lan` is also running, the page finds it on port 4263 and uses its rooms and its address. If not, the setup screen asks for the address, checks that something answers there and remembers it. The game then goes through the public relays, so that way does need the internet.
- **On a real website** there is nothing to find out: the link is the site's own address.

**If a phone can't open the link,** it's usually one of these: the phone is on mobile data or a guest network, a firewall on the computer blocks the port, or a VPN is on. The address under the QR code can be changed with **Link not opening?**

**Good to know**
- Browsers only allow some things on `https` or `localhost`. On a plain Wi-Fi address, a phone's screen can go to sleep, and copying the link works in an older way. Open the game itself on `localhost`, not on the Wi-Fi address, so the screen that runs it stays awake.
- Anyone on the Wi-Fi can open the pages in `site/` while it runs, and nothing else on the computer. Other websites that are open in a browser can't get into a room. A device that floods the server is disconnected.
- A phone that drops off the Wi-Fi notices within about 10 seconds, reconnects by itself and keeps its seat.
- If the server stops in the middle of a game, the game waits. Start it again and everyone is back in within a few seconds.
- The pages of the online version can't do this by themselves: a website can't make two phones on one Wi-Fi talk to each other without a server in between.

---

## The platform page and adding a game

`site/index.html` is small and self-contained:

- **Header:** the Who What logo, a tagline and a room-code box.
- **Grid:** cards built from the `GAMES` array.
- **Footer.**

Each `GAMES` entry is `{id, name, col, blurb, tags, ready, href}`. The card art is an inline SVG in the `ART` map, keyed by `id` and drawn on a 320 × 180 canvas. The first entry is the featured card, which spans two columns and two rows on wider screens. Playable cards (`ready: true`) link to `href`. The others show "Coming soon" and explain that when tapped.

**To add a game**
1. Create `site/<game>/index.html`. Load `../fonts/fonts.css` and `../shared.css`, then `../qrcode.js` and `../shared.js`, and copy the top bar from Math Battle, including the `‹ Who What` link back to `../index.html`.
2. Give it the same screens as the others: `welcome()`, `poster()` and the rest are in [How every game goes](#how-every-game-goes), and it needs all three ways to play. A game where everyone answers the same questions at the same moment gets all of that by calling `quickGame()` (see [The quick games](#the-quick-games)). Any other game also calls `exitGuard()`, so that nobody leaves it by accident.
3. Give it a letter in `ROOM_GAMES` in `site/shared.js` (see below), but not I or O, which codes leave out. If its players send a new kind of message, add the type and its fields to `worker/room.mjs`, which drops everything it doesn't know.
4. Add or update its `GAMES` entry. Set `ready: true` and `href: '<game>/index.html'` once it's playable.
5. Add it to `dev/tests/flow.js`, correct the numbers of playable and coming-soon games in `dev/tests/platform.js`, and add a test of its own in `dev/tests/`, listed in `dev/run-tests.js`.

**Room codes:** the first letter says which game a code belongs to. Math Battle codes start with **M**, Fact or Fake codes with **F**, Who Da Contri? codes with **C** and IPL HAWA codes with **H**. Cinephile has every other letter. `ROOM_GAMES` in `site/shared.js` holds the list, `newRoom(game)` makes codes that follow it, and `otherGame()` sends a player who opens a code on the wrong game's page to the right one, so every join box takes any code. Each letter leaves about 13,800 codes for its game.

**What the games share:** `shared.css` has the colors, type, top bar, panels, buttons, clock, dialogs, welcome screen, poster, invite box, final scores and player-screen basics. `shared.js` has `$`, `esc`, `btn`, `burst`, sound (`SFX`), both transports, room codes, the screens from the welcome to the final scores, `pickDev()`, `seatTag()`, `qrSvg()`, `toast`, `ask` and `confetti`. It is a plain script, so its names are visible to every page that loads it. The home page keeps its own styles and only uses the room-code helpers.

Links between pages use explicit `index.html` paths (`cinephile/index.html`, `../index.html`), so they work on any static host and in the claude.ai preview.

---

## Cinephile: how it plays

A movie quiz with buzzers, for 2 to 4 teams (4 works best) or 2 to 6 solo players. Whoever starts a game decides what it's about. After Online or Local, the setup screen has three steps:

1. **What to guess:** the movie, the star, the dialogue, or any combination of them. Each one is a round of the game.
2. **The genre:** Marvel, DC, Bollywood, Hollywood, Anime or Sitcoms. All the questions come from it.
3. **The players:** teams or solo, their names, keys or the invite, and the clocks.

The poster at the top shows what was picked so far, each with **Change**. In the middle of a game, changing the rounds or the genre starts a new one, so the page asks first. Names, keys and clocks can change without that.

The rounds are always played in the same order, and the highest combined score wins. A game of movies or dialogues alone takes about 7 minutes, of stars alone 10, and of all three rounds 24.

| Round | What happens | Points |
|---|---|---|
| Guess the Movie | 10 clues: emoji, a 3-word plot, or a place and year. 4 choices. | 3, plus 1 for the release year (no bonus when the year is in the clue) |
| Guess the Star | 8 stars, 5 clue cards each, from hard to easy: an early role, another role, something good to know, the famous role, and the initials. A new card comes every 15 seconds. 6 choices. | 5, 4, 3, 2 or 1, depending on how many cards are showing |
| Guess the Dialogue | 10 famous lines: which movie it's from, who said it, or how it ends. 4 choices. | 2, plus 1 for a second pick: where the line is from, or who says it when the question was the movie. A few lines have no second pick. |

**Two genres are a little different.** Sitcoms asks for the show, so its first round is "Guess the Show". In Anime the stars are the characters, with their power, home, friends and trademark as clues.

**The app is the host**
- **It runs everything:** after **Start the game**, the app opens the buzzers, runs every clock, checks the answers, adds and takes off points, and moves on to the next screen by itself. If nobody touches anything, a game still reaches the final screen, in about 24 minutes with all three rounds.
- **Answers are picked, not spoken:** the team that buzzes picks from choices on the screen, so the app can judge them.
- **The person at the game screen can play too:** when everyone is on their own device, the "Are you playing too?" panel on the setup screen gives them a team, or a solo spot, on that same screen.
- **What people can still do:** **Pause** stops every clock, **End game** makes the scores so far the final ones, and → (or the skip button) cuts a wait short. Nobody can change a score or judge an answer.
- **Keep that tab open and in front:** the game runs in the browser tab that started it.

**Solo or teams** (chosen in step 3)
- **Teams:** players pick one of the teams on their phone. Any number of people can share a team.
- **Solo:** there are no teams to pick. Each player types a name on their own phone or laptop and gets their own score and buzzer. On one screen, names can also be typed in on the setup screen for people who use the keyboard. The rules below say "team", and in solo that means one player.
- **Joining late:** a new solo player can join at any time, as long as there is a free spot. Someone who lost their phone gets their spot back by typing the same name on another one. Around one screen, whoever joins with a phone during the game gets a new spot, because somebody can be playing with a key on one that has no name yet.
- **Limits:** solo stops at 6, because there are six colors and six buzz keys. Switching between solo and teams starts a new game.

**Buzzer rules**
- The first team to buzz gets 10 seconds to pick an answer from the choices.
- A right answer earns that question's points. If there is a bonus, the team then gets one more pick for 1 more point. A wrong bonus pick costs nothing.
- A wrong answer, or running out of time, costs 1 point and locks that team out of the question. Everyone else can buzz again, with the wrong choice crossed out and at least 5 seconds on the clock.
- If nobody gets it within 20 seconds, or by the end of the last card about a star, the answer is shown and nobody scores. The same goes when only one choice is left, or when every team is out. On their own devices, a team that nobody plays for doesn't keep the others waiting.

**Which questions a game gets:** `CINE.draw()` starts with questions this browser hasn't had yet, avoids two about the same movie, and mixes the kinds of clue. The ones it has had are kept under `who-what-cinephile-seen`. Every genre has enough for two games before anything comes back, and then the ones from longest ago come first.

**Waits between screens** are in `PACE`, in seconds: rules 45, round intro 20, get ready 3, answer shown 7, round scores 12. After the last question of the last round, the game goes straight to the final scores. The question, answer and clue clocks are set on the setup screen.

**On one screen,** teams buzz with their key, by tapping their name, or with a phone: **Phone buzzers** shows a code that turns phones into buzzers.

**Keyboard**
- **One screen:** team buzz keys default to Q, P, Z, M, G and J. 1 to 6 picks an answer, so those can't be buzz keys. Space pauses and → skips a wait.
- **Own devices, online or on the Wi-Fi:** Space or Enter buzzes for your own team, 1 to 6 picks an answer, and → on the game screen skips a wait. Pause is a button on that screen.

---

## The quick games

Math Battle, Fact or Fake, Who Da Contri? and IPL HAWA take about 5 minutes, for 1 to 12 players on their own devices or up to 6 around one screen. Everyone gets the same question at the same moment. The answer stays up for a few seconds, and then the next question starts by itself, unless someone presses **Pause**. At the end, most points wins, and equal scores share the place.

**On everyone's own device** (Online, or Local with own devices), players scan the QR code or enter the room code, then type a name. The person at the game screen can join in from there. There is one try per question. When everyone has had theirs, the question ends. On the room servers it also ends 3 seconds after the last one still thinking has left. Someone who only reloads the page is back before that.

**Keyboard on the game screen:** → skips a wait, and on one screen Space pauses, as in Cinephile.

**Late presses don't count.** A buzz or a pick in the first half second of a question was meant for the one before, and so was the rest of a quick row of clicks, such as the second half of a double click. An answer that has just come up can't be skipped for half a second either. Otherwise such a press could answer a question that nobody has read, skip an answer that nobody has seen, or start a new game over the final scores.

**New questions come first.** Fact or Fake, Who Da Contri? and IPL HAWA pick from a list, and every device remembers what came up on its screen: the game screen and each player's own device. So whoever starts the next game, nothing they have already had comes back while there are new ones. Once a device has had them all, each is picked at random from the half that was had longest ago, so old games don't come back just as they were. Someone who wasn't there can still bring up a few that the others have had. The lists are kept in the browser, under `who-what-fact-seen`, `who-what-contri-seen` and `who-what-hawa-seen`. In the last two, a player's own device only learns which country or cricketer it was when the answer comes up, and remembers it then.

**They share an engine,** `site/quick.js`, with `site/quick.css`: the setup screen, players, clock, rounds, scores, messages and player screens. A game's own page calls `quickGame({…})` with what is different about it, such as how to make the questions and draw them. The top of `quick.js` lists every field. The main choice is `race`:
- **`race: true`** (Math Battle): the first right answer ends the question, and only the fastest player scores. Around one screen, players buzz before they answer.
- **`race: false`** (Fact or Fake, Who Da Contri? and IPL HAWA): everyone who is right scores, and nobody sees who is right until the question is over. In Fact or Fake, `picks` are the two answers to choose from, and around one screen every player has a key or a button of their own for each.
- **`clues: 3`** (Who Da Contri? and IPL HAWA), together with `race: false`: the clues of a question come one by one, `set.secs` apart. An earlier right answer scores more, and a wrong one costs a point. Around one screen, players buzz, as in a race.
- **`kinds`** (IPL HAWA): one more thing to pick on the setup screen, with its label and choices. There it is **Guess from**: Clues, Photos or Both. The pick is `set.kind`. It is checked like the other settings when it comes over the network, and a game that was saved without it gets the one in `set`.

**State:** `S = { v, view, mode, resume, room, hostKey, players:[{pid, name, color, dev, me, pts, best, right}], names, set:{n, level, secs, kind}, g, saved }`, saved under `who-what-math-v1`, `who-what-fact-v1`, `who-what-contri-v1` or `who-what-hawa-v1`. `resume` is what **Continue** goes back to, and `names` are the ones typed for one screen. `g` is the game in play: `{ id, n, qs, i, ph, at, ans:[{pid, ms, ok}], due, win, hold, buzz, used, look, last }`, where `ph` goes ready → open → done, and with buzzers around one screen open → buzz → open … → done. With clues it also has `clue` (the latest one that is out, from 0) and `up` (when it came), and each answer has `w` (its points). Pausing a game, leaving it and reloading its page all swap a question that was on screen for a new one, because people have seen it. After two hours, the players are cleared.

**One view for everyone:** `gameState()` builds what is sent to players, and the game screen draws itself from the same object. Players rebuild it field by field in `readState()`. The answer and what explains it are only in it once the question is over.

---

## Math Battle

Everyone sees the same sum, and the fastest correct answer wins the point. It is one of [the quick games](#the-quick-games).

**Settings:** 5, 10 or 15 sums, Easy or Tricky, and 10, 20 or 30 seconds for each sum. After each sum, the winner, everyone's times and the BODMAS working are shown for 6 seconds, one step at a time.

**On everyone's own device,** each player gets a number pad, or can type on a keyboard: digits, Backspace and Enter. A wrong answer means sitting that sum out.

**Around one screen,** for up to 6 players
- **Buzz, then type:** whoever knows the answer presses their own key (Q, P, Z, M, G and J) or taps their name. The sum is covered, and they have 3 seconds to type the answer. What has been typed by then counts, also without pressing Go.
- **Right:** 1 point, and on to the next sum. **Wrong, or nothing typed:** 1 point off, and that player sits the sum out. The others go on, with at least 5 seconds on the clock.
- **Why it's like that:** buzzing early and working it out afterwards shouldn't pay. The short time, the covered sum and the lost point see to that, and a wrong answer in Cinephile costs a point too. Presses in the first half second are ignored, because they were meant for the sum before.
- **Alone:** no buzzing, just the number pad. The final screen says how many were right.
- **Nothing moves:** the sum, the buzzers and the number pad fit the window without scrolling, from a phone to a TV, and every buzzer keeps its place for the whole game. People tap them without looking.

**The sums** (`site/math/questions.js`) come from the lists in `PATTERNS`. Easy has two operations, and Tricky has three, or a square. Every number on the way is whole and at least 1. Each sum is a small tree, and its text, brackets, answer and steps all come from that tree. To add a kind of sum, add a line to `PATTERNS`: the test checks 600 sums against JavaScript's own arithmetic every time.

**Who was fastest:** each screen times its own player from the moment the sum appears, so a slow connection doesn't cost anyone the point.
- After the first right answer, the game waits 0.7 seconds (`GRACE_MS`) for one that was given sooner but arrives later. It doesn't wait if everyone has answered.
- A player's time can be at most 1.5 seconds (`LAG_MS`) less than what the game screen measured, so a made-up time can only gain that much.

---

## Fact or Fake

Everyone sees the same claim and picks **Fact** or **Fake**, and everyone who is right scores. It is one of [the quick games](#the-quick-games).

- **Simple ones** are worth 1 point. Their topics are animals, food, space, your body, places, everyday life, games, show time (films and stories), music, India, technology, and back to school.
- **Hard ones** are worth 2 points. Each comes from one of five characters with a face of their own: the Scientist, the Expert, the Critic, the Historian or the Explorer.

**Settings:** 5, 10 or 15 questions, 10, 15 or 20 seconds for each, and Simple, Mixed or Hard. In a mixed game about a third are hard, and the last one always is. A question ends as soon as everyone has picked. Then the answer, the reason and how everyone did are shown for 8 seconds. If the claim was fake, the teller's nose has grown.

**On everyone's own device,** each player gets two big buttons, or can use the ← and → keys. The game screen may be the one that everybody looks at, so until the answer is up it shows who has picked but not what, not even for someone who plays there.

**Around one screen,** every player has two keys of their own, one for Fact and one for Fake (Q and W, O and P, Z and X, N and M, T and Y, V and B), or two buttons to tap. Their cards show who has picked, not what. Held upright, even six people can share one phone, unless it's a very small one: all their buttons fit on it, several of them can tap at the same moment, and once the answer is up the cards get smaller, so that everyone sees how they did.

**The statements** are in `site/fact/questions.js`: 270 simple ones and 157 hard ones. To add one, add a line under a topic or a character: `[FACT, 'the claim', 'the reason']` or `[FAKE, …]`. Type ’ and “ ” in the text, because an ordinary ' ends it too early.
- **Check it first.** The claims and reasons of the first 234 were checked against web sources in December 2026. The other 193 come from a list of funny questions, where only the doubtful ones and those that can go out of date were looked up. Word it so that nobody at the table can argue with the answer.
- **Don't let the wording give it away.** Fakes easily end up with words such as "only", "always" or "exactly", and facts with a surprising detail. Mix that up, or players learn to guess from the wording. Some of the funny ones, such as the viruses with tiny hammers, are easy on purpose. Those are never hard ones.
- **Keep it short:** at most 95 characters for the claim and 105 for the reason, so that it fits on a small phone. The test checks this.
- **A new topic** needs at least 4 facts and 4 fakes, and a name of at most 20 characters.
- **A new character** needs at least 4 facts and 4 fakes, and a face in `WHO` in `site/fact/index.html`. The rules then name it as well. One of the pictures on the welcome screen shows the first five, and the test says that there are five.

**Which ones a game gets:** `FACTS.make()` tosses a coin for every question, so counting facts and fakes doesn't help anyone. It only makes sure that each kind gets at least a fifth. It spreads the topics out and starts with [statements this device hasn't had yet](#the-quick-games). That's enough for more than 30 mixed games of 10 before one comes back, over 20 simple ones or about 10 hard ones.

---

## Who Da Contri?

Three pictures from one country: a famous person, a food and a famous thing. It is one of [the quick games](#the-quick-games). At first only the person is clear, and the other two are colored squares. The food clears up next, and then the famous thing.

| Pick | Right | Wrong |
|---|---|---|
| Only the person is clear | 3 | -1 |
| The person and the food | 2 | -1 |
| All three | 1 | -1 |
| None | 0 | |

There are four countries to choose from, and one try. With four, a blind guess on the first picture is worth nothing on average, so guessing doesn't pay. Scores can go below zero.

**Settings:** 5, 10 or 15 rounds, and 5, 10 or 15 seconds for each clue. In an Easy game the wrong countries are from other parts of the world, and in a Tricky one they are neighbors, or easy to mix up. The clock counts down to the next clue, and the **Next clue** button on the game screen brings it sooner. After the last clue the same button shows the answer. The answer, all three pictures with their names and everyone's points stay up for 7 seconds.

**On everyone's own device,** each player picks for themselves, with a tap or the keys 1 to 4, and everyone who is right scores. Until the round is over, nobody sees who is right or what someone picked. What counts is the clue that was on the player's own screen, so a slow connection costs nothing. The round ends early when everyone has picked.

**Around one screen,** for up to 6 players, whoever knows it presses their own key (Q, P, Z, M, G and J) or taps their name, and has 5 seconds to pick. The clues wait meanwhile. Right ends the round. Wrong, or no pick in time, costs a point. That country is crossed out, and the others go on, with at least 5 seconds before the answer comes.

**Hidden pictures stay hidden:** for a covered picture, players' pages only get 8 x 6 colored squares. The name of the photo comes with the clue, and says nothing about what is on it. As in Fact or Fake, someone who reads the page's source can still find the answers.

**The countries** are in `site/contri/questions.js`: 40 of them, with three pictures each. The top of that file says what is in a line. To add a country, add its line and run:

```bash
npm run photos
```

It gets the new photos from Wikimedia Commons, cuts them to size, and writes `site/contri/img`, `photos.js` and `credits.html`, and `dev/photos.json`. It refuses photos that aren't in the public domain or under a CC0, CC BY or CC BY-SA license. If Commons is busy, it keeps what it has and says when to run it again. The same goes for changing a photo or its cut. The test fails until the photos match the list.
- **Look at every photo:** the right thing, sharp, and no flag, team shirt or writing that gives the country away. If there is, cut it off.
- **Mind what countries share.** The last list in a line has the countries that are never offered beside it, because one of the pictures could be from there too.
- **Captions** have at most 45 characters. What comes after the first comma is left out where there is no room for it.

**Which ones a game gets:** `COUNTRIES.make()` starts with [countries this device hasn't had yet](#the-quick-games), from different parts of the world. That's enough for four games of 10 before one comes back.

---

## IPL HAWA

Guess the cricketer from three clues. It is one of [the quick games](#the-quick-games), and plays like Who Da Contri?. A round is in words, or it is a photo:
- **In words:** at first only his IPL teams are there, in order, as colored name tags. Then comes what he does and his country, and then what he is famous for.
- **A photo:** at first only his eyes are there. Then his lips too. Then his whole face takes their place.

| Pick | Right | Wrong |
|---|---|---|
| On the first clue: only his teams, or only his eyes | 3 | -1 |
| On the second: what he does too, or his lips too | 2 | -1 |
| On the third: all three, or his whole face | 1 | -1 |
| None | 0 | |

There are four names to choose from, and one try. Scores can go below zero.

**Settings:** 5, 10 or 15 rounds, and 5, 10 or 15 seconds for each clue. **Guess from** is Clues, Photos or Both (`set.kind`, which the engine calls `kinds`). A game of both takes turns, and asks in words for the cricketers who have no photo, so that the others are left for the photos. When only a few have none, they come up now and then, so that the first game isn't always about the same few. A game that was saved before there were photos has both. In an Easy game the wrong names never played for any of his teams. In a Tricky one they all played for one of them, and if possible they do the same as he does. The **Next clue** button, the 7 seconds for the answer, playing on own devices and buzzing around one screen are the same as in [Who Da Contri?](#who-da-contri).

**Hidden clues stay hidden:** players' pages get a clue, or a part of the photo, when it comes, not before, and the right name when the round is over. The parts are files whose names say nothing. As in the other quick games, someone who reads the page's source can still find the answers.

**The i on the photo:** with the answer, a small **i** at the corner of his face opens the page the photo is from, in a new tab. It isn't there earlier, because that page says who he is. Every page looks the address up in its own `photos.js`, so it never comes over the network. **Who took the photos**, under the settings, opens `credits.html`, which lists them all.

**A game by fans:** it isn't connected to the IPL, any team or any player, and the setup screen says so. It has no logos. "IPL" is a trademark, so think about the name again before promoting the site widely or making money from it. A free license on a photo is about the photographer's rights, not the player's. That is fine for game nights, but get advice before making money with players' faces.

**The cricketers** are in `site/hawa/questions.js`: 96 of them, one line each. The top of that file says what is in a line. To add one, add a line and run `npm test -- hawa hawa-one-screen`, which also checks that his clues fit on every screen.
- **Teams** count when he has played a match for them. A team that changed its name is there once, under today's name. When he comes back to a team, it is there again.
- **What he is famous for** has at most 62 characters, doesn't have his name in it, and is true for nobody else on the list. Give the season, so that it stays true: "in 2016", not "the most ever". Only friendly things, about his cricket.
- **The wrong names** come from the teams, so there is no list of those. Two players with exactly the same teams are never offered together, because the first clue would be true for both.

**The photos** are in `dev/faces.js`: one line for each cricketer who has one, 92 of the 96 now: 65 from Wikimedia Commons, and 27 from teams, leagues and cricket boards, which still have to say yes. The others only come up in words: Vaibhav Sooryavanshi is under 18, and no good photo of Ruturaj Gaikwad, RP Singh and Sohail Tanvir turned up. The top of that file says what is in a line. After a change, run `npm run photos`, which fetches what is new, cuts it and writes `site/hawa/img`, `photos.js` and `credits.html`, and `dev/faces.json`. A photo is from one of two places:
- **Wikimedia Commons**, in the public domain or under a CC0, CC BY, CC BY-SA or GODL-India license. GODL-India is the Indian government's open license. These only need the credit that the credits page gives. With any other license, the script stops.
- **Anywhere else on the internet**, as `{url, page, by}`: the photo, the page it is on, and whose it is. Such a photo belongs to someone, so it is only for trying the game at home until they have said yes. Then add `ok:true`. `npm run photos` says who is still without a yes, and `npm run photos -- cleared` leaves those out. Run that one before the game goes online.

Three parts are cut from a photo: his eyes and his lips, each 3 wide and 1 high, and his face, 4 wide and 5 high. A cut is `[x, y, width]`: its middle and how wide it is, in percent of the photo. As a start, the eyes are 0.9 times as wide as his face, the lips 0.8 times and the face 1.9 times, and wider when he holds his head at an angle or is small on the photo, because a band has to come out at least 100 pixels wide. Then look at the three files and move the cuts until they fit.
- **Look at every photo:** it is surely him, he looks at the camera, and nothing covers his eyes or his lips. The page of the photo has to say who he is.
- **Nobody under 18** gets a photo.
- **Photos are only cut and made smaller.** Nothing on a face is changed.
- **Check every fact.** The teams, numbers and matches of the first 96 were checked against the match records of [Cricsheet](https://cricsheet.org/downloads/), and prices, awards and nicknames against news and reference sites.

**After every season:** add the new teams of players who moved, check that what they are famous for is still true, add new players, and then change `UPTO`, which the setup screen shows. It says IPL 2026 now.

**Which ones a game gets:** `CRICKETERS.make()` starts with [players this device hasn't had yet](#the-quick-games), and mixes batters, bowlers and the others. That's enough for nine games of 10 before one comes back.

---

## How the code is organized

This section covers Cinephile. The questions are in `site/cinephile/questions.js` (see [Content](#content-questions-and-genres)). Everything else is in `site/cinephile/index.html`, in this order:

1. `<style>`: all CSS, written as flat rules. See [Design system](#design-system).
2. Static markup: top bar (`#top`, `#nav`, tools), `#stage` (views render here), `#board` (team chips), `#modal`, `#toast`.
3. `qrcode.js` and `shared.js`, both from the folder above, and `questions.js`. The helpers, sound, networking and dialogs, and what every game shows from the welcome screen to the final scores, are in `shared.js`.
4. One `<script>` wrapped in `{ … }`, with these sections (search for the `/* ---------- name ---------- */` comments):

| Section | What's in it |
|---|---|
| the rounds | `FMTS` (the rounds, in the order they are played), `ROUND` (their points and about how long they take), `rounds()` (the ones this game has), `cfg(round)` (what a round is called and how it works, in the words of the genre), `lengthOf()`, team defaults |
| helpers | `total`, `active`, `seatName`. In `shared.js`: `$`, `esc` (HTML-escape), `shuffle`, `btn()`, `burst()` (comic starburst SVG) |
| pictures | `PIC` (the pictures on the three cards of step 1), `clapper()`, `filmStrip()`: drawn as inline SVG |
| state | `S` (the game), `fresh()`, `save()`/`load()` (localStorage), `before()` (what stays from a Trivia Night save), `commit(fn)` (mutate, save, render), `seen()` and `had()` (the questions this browser has had) |
| clocks | `C.main` (the question, or the next clue about a star), `C.ans` (picking an answer) and `C.flow` (the wait before the app moves on), with `cStart`, `cPause`, `cResume`, `cStop`, and `paintClocks()` on a 100 ms interval. They live outside `S`. |
| sound (`shared.js`) | Web Audio tones in `SFX` (buzz, right, wrong, tick, fanfare…) |
| phones: MQTT client (`shared.js`) | `mqttClient()`, a minimal MQTT 3.1.1-over-WebSocket client, and `relay()`, which connects to two brokers at once and drops duplicates |
| phones: the game screen side | `netStart`/`netStop`, `bcast()` (publish state), `hostMsg()` (handle buzz, answer, hi), `phoneState()` (what players get), the join panel, solo seats |
| phones: the player side | `phoneBoot`, `phoneJoin`, `phoneRender` (compact buzzer for one screen), `phInfo` (what a player can do right now: a button, or answers to pick from), `cleanMirror` + `mirrorRender` (full game view for own devices), player key and tap handlers |
| small UI (`shared.js`) | `toast`, `modal`, `ask` (confirm dialog), `confetti` |
| navigation | `go(view)`, `resume()`, `toStep(n)` (another step of the setup), `anew(view)` (another game with the same players and other questions), `finish()` (to the final scores), `inProgress()`, `stopClocks()` |
| the app runs the game | `PACE` (how long each wait is), `beat()` (the wait that is on now and what follows it), `auto()` (starts the clock each moment needs, before every redraw), `skip()`, `hold()` (pause) |
| playing from the game screen | `mySeat()`, `myBar()`: the buzzer and choices of the person at the game screen, when everyone is on their own device |
| playing a round | `itemOf` (a question with its answer), `shownOf` (as much of it as everyone may see by now), `choices` and `rightOf` (what can be picked, and what is right), `qBegin`, `qStart`, `stageUp` (the next clue about a star), `buzz`, `pick` (judges and scores), `endQ`, `timeUp`, `qNext` |
| views | one function per view, returning an HTML string: `homeView`, `setupView` (with `roundStep`, `genreStep` and `playerStep`), `rulesView`, `qView` (with `introView` and `endView`), `finalView`, plus the reel pictures of the welcome screen (`demoSlides`), the `VIEWS` map, `board()`, and `render()`, which redraws `#stage` and `#board` and calls `bcast()`. After every redraw `follow()` brings what is new into sight on a small screen (the newest clue, the choices, the answer), and `aloud()` says it to a screen reader. |
| actions | the `A` map of click actions (`data-a="…"` on buttons), adding and removing players, and keyboard and input handlers. The second half of a double click, or of a number pressed twice, does nothing on what the first half brought up: `calm()` and `first` see to that. |
| boot | starts in player mode if the URL has `?room=` or `?join`. Otherwise it loads the saved game, puts it right with `mend()`, and always opens on the welcome screen, with a Continue button when a game is in progress. Then `takeCharge()` connects it, unless another tab runs the game. |

**Views:** `home`, `setup`, `rules`, `movie`, `star`, `dialogue`, `final`.

**How it runs itself:** every change redraws the page, and `render()` calls `auto()` first. `auto()` looks at `S`, works out which clock this moment needs and starts it if it isn't running. When a clock runs out it changes `S`, which redraws, which starts the next clock. Nothing about the flow is stored apart from `S`, so a reload carries on from the same place. To add a step, give it a line in `beat()` and a time in `PACE`. Never add a step that waits for a person.

**"Host" in the code** (`hostMsg`, `hostKey`, `role=host`, the `host` topic) means the page that runs the game, not a person.

**Player pages:** `?room=ABCD` joins that room, and `?join` shows a room-code form. The page that runs the game builds the join link and QR code from its own address.

**The old address:** Cinephile used to be Trivia Night, in `site/trivia/`. A small page there sends everyone on, with the room code, so old links and QR codes still work.

---

## State

`S` is plain JSON, saved to localStorage under `who-what-cinephile-v1` after every change.

```js
S = {
  view, step, resume,                  // step: where the setup is, 1 to 3. resume: view to go back to from home
  mode: 'online' | 'wifi' | 'local',   // own devices anywhere, own devices on one Wi-Fi, or one screen
  fmts: ['movie','star','dialogue'],   // what to guess: one, two or all three of these
  genre: 'marvel',                     // the id of a genre in questions.js, or '' until one is picked
  solo,                                // true: every entry in teams is one player
  n,                                   // how many are in play: 2 to 4 teams, or 2 to 6 solo players
  teams: [ { name, color, key, dev, s: { movie, star, dialogue } } × 6 ],   // only the first n are used. dev: the solo player's device id
  tn,                                  // team names, kept while in solo
  set: { q, a, stage },                // clock seconds: a question, picking an answer, each clue about a star
  room, hostKey, phones,               // 4-letter room code and the key that goes with it. phones: phone buzzers on or off
  you, dev,                            // own devices: the person at the game screen, their team, or their device id in solo
  q: { movie, star, dialogue: { ids:[], i, ph, buzz, locked:[], win, got, bonus, st, timeout, opts:[], tried:[] } }
     // ids: the questions of this round, as places in the genre's list. i: which one is on
     // ph: intro → ready → open ⇄ buzz → (bonus) → done … → end ; st = how many clues about the star are showing, 1 to 5
     // opts: the choices on screen, shuffled. tried: the wrong ones already picked
}
```

- **Changing state:** every change goes through `commit(() => { … })`. That keeps saving and rendering in one place, and rendering is what keeps the game moving.
- **Old saves:** from a save of Trivia Night (`marvel-trivia-night-v1`), `before()` keeps the players, their keys and the clocks. The game itself can't go on, because it had other rounds. It gets a new room, because the old page can still be open in another tab, with the old game in the old room. `mend()` does the same when the questions of a saved game no longer exist.
- **Team count:** it can change in the middle of a game. `reseat()` then makes sure that no missing team is still picking an answer or locked out.
- **Solo seats:** `takeSeat()` gives a device the first empty seat, or a new one, and `dropPlayer()` removes one and moves the others up.
- **Buzz keys:** `fixKeys()` keeps all six keys different, including those of teams not in play yet, and none of them a number that picks an answer.
- **Clocks:** these are deliberately not in `S`. After a reload, `auto()` starts the current one again from the top. Pausing isn't saved either.
- **claude.ai preview:** `window.claude.hot` is only used by that copy, to keep state across republishes. It does nothing on Netlify.

---

## Networking: phones and online play

This is written for Cinephile. The quick games use the same transports, topics and `hi` message, with their own `state` (marked `g: 'math'`, `g: 'fact'`, `g: 'contri'` or `g: 'hawa'`) and only `ans` as the player's move. On the public relays they also republish every 2 seconds while a question is open, because a lost message would matter more there. A player's page sends its answer again every 1.5 seconds until the game has it, in case the connection was down.

There are two transports with the same interface, so game code doesn't care which one is in use:

- **A room server** (`cfRelay()`), used when `/api/health` says that there are rooms. There are two of them, with the same rules: Cloudflare for the website (see [Cloudflare: the room server](#cloudflare-the-room-server)), and the one that `npm run lan` starts (see [Playing on the same Wi-Fi](#playing-on-the-same-wi-fi)).
- **Free public MQTT relays** (`relay()`), used everywhere else: Netlify, a plain file server, or when `?broker=` is in the address. Setup needs no account:

```js
BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt']
```

**How messages flow**
- **Both relays at once:** every client connects to both and publishes to both. Each message carries a random `id`, and the receiver drops the second copy. If one relay is down, the game keeps working. This failover was tested by killing and restarting relays mid-game.
- **Override:** `?broker=url1,url2` replaces the list, which is how the local relays are used.
- **Topics:** `mtn-trivia/v1/<ROOM>/host` (the page that runs the game → players, retained so a new phone gets the latest state at once) and `mtn-trivia/v1/<ROOM>/in` (players → that page). The names in front are from the first version of the site.

| Message | Direction | Fields |
|---|---|---|
| `state` | host → players | `ts` (increasing; players ignore older ones), `v` (view), `n`, `teams:[{n,c,s}]`, `mode`, `clk`/`aclk`/`fclk` (snapshots of the three clocks), `hold` (1 while paused), `held` (1 while a game waits behind the welcome or setup screen), `b` (changes when the game screen is reloaded), `q` (which question of which round, the clue once it's shown, the choices after a buzz, the answer once it's over), and when everyone is on their own device `full` (see below) |
| `hi` | player → host | `dev` (device id), `team`, `need` (1 asks the host to resend state), and in solo `name` (asks for a seat, or renames the player) |
| `buzz` | player → host | `dev`, `team`, `k` (which question the player saw: the first letter of the round and a number, such as `m:3`) |
| `ans` | player → host | Cinephile: `dev`, `team`, `k` (`m:3:buzz` or `m:3:bonus`), `a` (which choice, counted from 0). Quick games: `dev`, `k` (which game and question), `a` (the answer: a number in Math Battle, 1 for fact or 0 for fake in Fact or Fake, and which choice, counted from 0, in Who Da Contri? and IPL HAWA), `ms` (how long the player took) |

- **Solo:** `state` also has `solo`, `closed` (no free seat) and, for each player, `d`: a short hash of their device id, which is how a phone finds its own seat. The host goes by `dev` and ignores `team`, so on the room server nobody can buzz or answer for someone else. Each browser tab counts as its own device (`pickDev()`).
- **Stale actions:** the host ignores a buzz or an answer whose `k` doesn't match the current question, so a late message can't land on the next one. When two teams buzz at once, the first one to arrive counts, and the other one sees who was faster.
- **Heartbeats:** the host republishes every 10 seconds. Players say hi every 15 seconds, and at once when `b` shows that the game screen has been reloaded. A phone counts as joined if it was heard from in the last 45 seconds. A player page that hears nothing from the host for 25 seconds says so. None of this applies to the room server, which reports joins, leaves and a lost host itself.

**What player screens show**
- **One screen:** the player page shows a compact buzzer, built from `state.q`.
- **Own devices, online or on the Wi-Fi:** the host also sends `full`: which screen is on, the players with their scores, the rounds, the genre and the clocks. The player page checks all of it, makes an `S` of its own out of it with `cleanMirror()`, and draws that with the host's own view functions, read-only and without the Pause and skip buttons. A bar at the bottom always has the scores, the clock and what the player can do.

**Privacy and safety**
- **Nothing before its time:** `shownOf()` decides how much of a question goes out: no clue before the buzzers open, only the clues about a star that are already showing, and the answer only once it's on the game screen. The list of questions is never sent. The `no-spoilers` test records everything a player receives and checks this.
- **Untrusted input:** anyone with the room code can publish to the room, so everything from the relay is treated as untrusted. Text goes through `esc()`, colors through `safeC()`, numbers are coerced, and `cleanMirror()` rebuilds the mirrored state field by field.
- **Which choice is right** isn't sent until the answer is shown: players get the choices, and the page that runs the game checks the pick.
- **Questions in the source:** the questions and answers are in `questions.js`, which every player's page loads too, so a determined player could read them. Moving content onto a server fixes this (see [Roadmap](#roadmap)).

**Other limits**
- **Fairness in Cinephile:** a buzz is credited when it reaches the page that runs the game. The person playing on that page has no delay, so they win near-ties. Between two other players, a near-tie goes to the faster connection.
- **Blocked networks:** some strict networks, like offices and hotels, block ports 8084 and 8884. Keyboard keys and taps still work there.

---

## Cloudflare: the room server

`wrangler.jsonc` serves `site/` as static assets and sends everything else to `worker/index.js`. What a room does is in `worker/room.mjs`, which the same-Wi-Fi server uses too, and `dev/tests/room-rules.js` plays the same exchange against both.

- **Static files:** any request that matches a file is served by Cloudflare directly and never runs the Worker. That's free and unlimited. Old `…/index.html` links redirect to the folder address with the query string kept, so join links keep working.
- **Health check:** `GET /api/health` returns `{ok:true, rooms:true}`. The game asks at load (`detectCF()`) to decide which transport to use. Only an answer without rooms, such as "not found", sends a page to the public relays. A slow answer is waited for and a lost one asked for again, because everybody else would be in the room. A server that is busy or broken (429, or 500 and above) is asked four times. After that its rooms don't work for anybody, and the relays do.
- **Rooms:** `GET /api/room/<CODE>/ws` (a WebSocket) reaches the Durable Object named after the room code: class `Room`, SQLite-backed, as the free plan requires.

**What a room does**
- **Host-owned rooms:** the host connects with `role=host&key=<S.hostKey>`. The first key to arrive claims the room code, stored in the object's storage. A different key gets the socket closed with code **4003**, and the game then picks a new room code by itself. Players can't pose as the host.
- **Relaying:** host messages on topic `host` go to every player, and the latest one is kept in memory for players who join later. Player messages on topic `in` (`hi`, `buzz`, `ans`) are rebuilt from known fields only and forwarded to the host. Each forwarded message is stamped with the connection's device id (so it can't be faked) and `sat`, the server's arrival time, ready for fair buzzing.
- **Presence** (topic `sys`): the host gets a `roster` of connected players when it joins and a `bye` when one leaves. A phone that is already back on a new connection when its old one closes hasn't left. Players get `{t:'host', on}` when the page that runs the game connects or drops. That replaces the timed heartbeats used on the public relays, so a quiet room sends nothing at all.
- **Staying in the free plan:**
  - The Hibernation API lets a room sleep between messages.
  - Keep-alive `ping`s are answered by Cloudflare itself (`setWebSocketAutoResponse`) without waking the room.
  - Game state stays in memory, so there are no storage writes per move.
  - A room's stored key is deleted after two weeks with no connections.
- **Limits:** messages over 256 KB are ignored. Each player can send at most 40 messages per 10 seconds.

**Free-plan budget:** about 100,000 requests a day (20 incoming WebSocket messages count as 1, outgoing ones are free) and 13,000 GB-seconds of room time a day. A room that's busy for a whole 25-minute game uses about 190 GB-seconds, so more than 60 such games a day fit for free, whether a game has 10 players or 500. Idle rooms cost nothing. Past that, Cloudflare's paid Workers plan is $5 a month.

---

## Content: questions and genres

Cinephile's questions are in `site/cinephile/questions.js`: 418 in six genres, and every genre has at least 22 clues for movies, 18 stars and 24 lines. The top of the file says what is in a line.

**To add a question,** add a line to a genre, in one of these forms, and then run `npm test -- cinephile-questions cinephile-setup`. That takes less than a minute and says what's wrong, also when a word is too long for a button on a small phone.

| Round | Kinds of line |
|---|---|
| Guess the Movie (`movies`) | `emoji`, `plot` (exactly three words) or `place` (a place and the year) |
| Guess the Star (`stars`) | `star`: the name, four clues from hard to easy, five wrong names. The game makes the fifth clue, the initials. |
| Guess the Dialogue (`lines`) | `which` (which movie?), `said` (who said it?) or `ends` (finish the line). The last three choices are for the second pick, and without them there is none. |

- **Every movie that's named has its year in `films`** at the top of its genre. The year bonus and the years behind the names come from there.
- **Only one choice may be right,** because the app accepts only one. Ask of each wrong one whether it fits as well: another film with that place, another actor in that role, another character who says that line. The questions were checked for this against web sources in December 2026, as were the years and the quotes. Check new ones too.
- **The line and the first answer are on screen during the second pick,** so they may not give that away. When someone's name is also in the title, as with Thor and Thor: Ragnarok, a wrong choice needs that name as well. Or ask for the end of the line, or leave the second pick out.
- **Clues about a star go from hard to easy,** and none gives away a later one. No wrong name may have the same initials.
- **Stars are people,** so stick to their work and to well-known, friendly facts.
- **Text and emoji only.** No flags, because Windows shows those as letters. Type ’ and “ ”, because an ordinary ' ends the text too early.

**To add a genre,** write its questions in the same file and give it a line in `GENRES` at the bottom: its name, an icon, a color, a few words for its tile, and what the five clues about a star are called. Its tile, its rounds and its questions then work by themselves. It needs at least 20 clues, 16 stars and 20 lines, so that a second game has other ones. The comment above `GENRES` explains the fields that some genres use to be a little different. `cinephile-questions.js` and `cinephile-setup.js` in `dev/tests/` list the genres, so add it there too.

---

## Design system

- **Fonts:** Bangers for titles and big numbers, Archivo 400–900 for body (its `wdth` axis is used for the wide ONLINE title), and Permanent Marker for the LOCAL title. Math Battle's numbers are in Archivo too, because in Bangers a 7 looks like a 1. The files are in `site/fonts/`, with their licenses, so nothing is loaded from another site and same-Wi-Fi play looks the same without the internet.
- **Colors:** ground `#1e1442` with a halftone dot pattern, bar `#120c2c`, panels white with 3 px black borders and hard black offset shadows. Accents are red `#ff3b2f` and yellow `#ffd60a`, with green `#1fa857` for correct. Cobalt `#2647d6` is used for clue cards and the Online tile. Each game has its own color for its poster: cobalt for Cinephile, red `#d62828` for Math Battle, purple `#8a3fd1` for Fact or Fake, teal `#00796b` for Who Da Contri? and burnt orange `#c2410c` for IPL HAWA.
- **Team colors:** `#ff4d3d`, `#2f8bff`, `#25c06a`, `#ffb000`, `#c45cff`, `#13c2cf`.
- **Components:** `.panel`, `.btn` (with `.red`, `.yel`, `.grn`, `.ghost`, `.big`), `.chip` (team card), `.clk` (conic-gradient clock ring), `.burst`, `.mode` (the Online and Local tiles), `.way` (the choices on the Local tile), `.poster`, `.modeb` (a badge on it), `.gobar` (the bar with the Start button, and the buttons of the final screen), `.held` (the yellow bar of a paused game), `.win` (who won), `.ply` (a player's card on one screen, with their buzzer or their own answers), `.fmt` (what to guess, with a tick), `.gt` (genre tiles), `.cc` (a clue about a star), `.pill` (player action button), `.opts` and `.opt` (answer choices), `.flow` (what comes next, and when), `.hush` (text for screen readers only).
- **Responsive:** must work from 360 px phones up to 1920 px TVs with no sideways scroll. A laptop's browser window is often only about 1366 × 625, so the welcome screen, and on the setup screen the whole invite with the Start button, have to fit that. `flow.js` checks it for every game. A window less than 500 px high, such as a phone held sideways, gets a tighter layout, in `quick.css` and in Cinephile's own styles. Motion is turned off under `prefers-reduced-motion`.
- **Naming:** class names are short, so check for collisions before adding one. `.pt` (setup poster text) once clashed with the player team picker, which is now `.ptm`, and `.sc` (demo slides) with the score on team cards, which is now `.csc`.

---

## Tests

Three ways to run the same games in headless Chromium:

- `npm test`: a static server (port 8080) and two local MQTT relays (ports 8888 and 8889), standing in for the public relays.
- `npm run test:cf`: local Cloudflare via `wrangler dev` (port 8787), running the real Worker and room server. Don't save changes in `site/` or `worker/` meanwhile: `wrangler dev` starts again then, which ends every connection, and tests fail.
- `npm run test:lan`: the same-Wi-Fi server (port 8790), the one that `npm run lan` starts.

To run only some of them, add their names: `npm test -- math wifi`.

| Test | Covers |
|---|---|
| `platform.js` | Platform home shows 9 games (5 playable, 4 coming soon). Tapping a coming-soon card explains it. The playable cards open their game, and `‹ Who What` comes back. The room-code box rejects short codes and sends valid ones to the right game by their first letter. Links to the old address of Cinephile go on to the new one, with the room code. No sideways scroll on a laptop or phone. |
| `flow.js` | Every playable game goes the same way, from what people see on the game screen and on a player's phone. Of two or three tabs that open together, exactly one runs the game. The welcome screen fits a laptop, also with a game to continue in a small window, where no picture is cut off, and on a phone everything in the pictures still fits. Online and both kinds of Local open the setup screen with the right badge. A game online can't start before somebody has joined, or once the last player has left. The whole invite and the Start bar are in sight in four sizes of laptop window. Pause, Invite, Resume, leaving and Continue, a page that Back brings to life again, a second tab, End game, the final scores, Play again and Change players or settings all work, a double tap on Start doesn't clear a paused game, not even a slow one, though going on tapping does, a double tap on Cancel doesn't press what was under it, and players read the same messages. Every way out asks first, on the game screen and on a player's phone: the link to all games, the game's name, Back, and the browser's own question for closing and reloading. Stay changes nothing, Leave goes back to where someone came from, and nobody is asked at the final scores. Space pauses on one screen, also right after clicking a button, and never starts a game. Typing a letter doesn't open the browser's search bar. A code nobody uses gets another try. On the room servers also: hellos that change nothing don't redraw the setup screen, a burst of them doesn't hold up messages to players, and invisible characters are taken out of names. |
| `cinephile-questions.js` | No browser. Every genre has enough of everything. Every question has the right number of different choices, exactly one that counts as right, a year for every movie that's named, no clue that has the answer in it, and no first answer that gives the second pick away. Six games in a row, many times over: nothing twice in a game, and nothing again while there are new ones. |
| `cinephile-setup.js` | The three steps before a game: at least one thing to guess, with the mouse and the keyboard, how long the game will be, the genre, the badges with **Change**, and only the clocks that these rounds need. Changing the rounds or the genre in the middle of a game asks first, and a yes keeps the players. The first two steps are in sight without scrolling in three sizes of laptop window. A double click doesn't press what comes up under it. Then every genre with every kind of round: the words fit the genre, every word of every answer fits on its button on a small phone, and nothing sticks out there or in a small laptop's window, where the clock is in sight too. |
| `autopilot.js` | With a fake clock and nobody touching anything, a game of all three rounds goes from the rules to the final screen, in order and in about the time that the setup screen says. Buzzing without answering costs 1 point. While paused, nothing changes. A game of one round goes straight to the final scores, and the next one has other questions. |
| `local-game.js` | On one screen, in every kind of round: buzz, wrong pick, lockout, right pick, bonus, time running out, the question ending when one choice is left, the clues about a star and what they are worth, a buzz that stops them, a double click that must not answer, a number pressed twice that must not answer the bonus as well, what a screen reader is told, a phone that buzzes and answers, and the final table, where the best score wins |
| `online-game.js` | An online game, and on the same-Wi-Fi server a game on own devices. The game connects through the expected transport. The person who started it plays on that screen, and a phone (iPhone 13 emulation) and a laptop player join by room code. They see the rules, the clues and what comes next. The laptop buzzes with Space and picks wrong, the phone picks right and gets the bonus, and everyone sees the answer. Nobody can buzz for another team. All three score, in all three rounds. When all three are wrong, the question is over, though nobody plays for the fourth team. The final scores show on players' screens. |
| `no-spoilers.js` | Records every message a player receives in three questions of each round (and checks there were plenty), then goes through them one by one: no clue before the buzzers open, only the clues about a star that are showing, no answer before the game screen shows it, nothing that says which choice is right, and nothing at all about later questions |
| `solo.js` | The setup screen offers Solo and 2 to 4 teams. Solo players join by name, duplicate names get a number, a reload keeps the seat, late players join in the middle of a game, around one screen on a spot of their own, removing one moves scores and whose turn it is with their players, the person at the game screen can take a seat, and solo stops at 6. On the room servers also: a device without a seat can't buzz or answer, and a lost player gets back in by name. |
| `math.js` | 600 sums and every worked step against JavaScript's own arithmetic. Players join from the home page and from Cinephile's join box. A key counts once however it's pressed. A wrong answer sits out, the first right one scores, and a player who answers sooner wins even when their message arrives later. The person at the game screen can play too. The answer isn't sent before the sum is over, and a made-up time gains at most 1.5 seconds. Time running out, reloading a phone and the game screen, shared places, playing again and removing a player. On the room servers also: a device without a seat can't answer. |
| `math-one-screen.js` | Math Battle around one screen: names, keys, buzzing by key and by tap, the covered sum, wrong and right answers, what was typed counting when the time runs out, everyone getting it wrong, a press that came too early, pausing, leaving and reloading, which all bring another sum, skipping, the final scores, and playing alone. With six players everything fits a small laptop window, a phone and a phone on its side, and no buzzer moves. A tap on Go doesn't press what comes in its place. It opens no connection. Hours later, nothing is left to go on with. |
| `fact.js` | Every statement's length and punctuation, no doubles, and both facts and fakes in every group. How games pick them: the right share of hard ones, never nearly all facts or all fakes, topics spread out, nothing twice, new ones first, and no old game again just as it was. Then a whole game with someone who plays at the game screen, a phone and a laptop: taps and arrow keys, one try, a pick while the connection is down, 1 and 2 points, who said what, what a screen reader reads out, time running out, reloading a phone and the game screen, skipping, a player who is away for a moment and one who leaves while the others wait, a tie, playing again, and a full room of twelve in a small laptop's browser window. The claim isn't sent before its question starts, nor the answer, the reason and who is right before it is over, and text from the network stays text. On the room servers also: a device without a seat can't answer. |
| `fact-one-screen.js` | Fact or Fake around one screen: six players with two keys each, all in sight in a small laptop's browser window, picking by key and by tap, once and in secret, a press that came too early or too late, a quick row of clicks that must not press the next button too, time running out, a pause and a reload that bring another statement, the final scores, and playing alone. Then one phone for four players, upright and sideways, where a finger that slides off a button picks nothing, and for six, who all press at once. On four sizes of phone, nobody has to scroll to their buttons or to how they did, not even under the longest statements. It opens no connection. |
| `contri.js` | Every country has three photos that match the list, are sharp and small enough, have a free license and are on the credits page, and at least five countries that are easy to mix up with it. How games pick them: four different choices with the right one anywhere, none that share a clue, new ones first, and no old game again just as it was. Then a whole game with someone who plays at the game screen, a phone and a laptop: one clue after the other by the clock and by the button, 3, 2, 1, 0 and -1 points, one try, a score below zero, what a screen reader reads out, a pick while the connection is down, reloads, players who leave, a pause, what each device remembers for the next game, playing again, and a full room of twelve on a small laptop and on a television. No picture is sent before its time, nor the answer and who is right before the round is over, and text from the network stays text. |
| `contri-one-screen.js` | Who Da Contri? around one screen: buzzing by key and by tap, a wrong pick, which is crossed out, and then a right one, no pick in 5 seconds, the clues waiting for a buzz, everyone getting it wrong, a pause that brings another country, nobody buzzing, the final scores, and playing alone. With six players and the longest names everything fits a small laptop window, two sizes of phone and a phone on its side, and no buzzer moves. It opens no connection. |
| `hawa.js` | Every cricketer has known teams, a role, something he alone is famous for that doesn't have his name in it, and enough wrong names at both levels. The text of each team tag is easy to read on its color. How games pick them: four different names with the right one anywhere, never two with the same teams, the levels, new ones first, and no old game again just as it was. Then a whole game with someone who plays at the game screen, a phone and a laptop, with the same checks as `contri.js`: no clue is sent before its time, nor the answer before the round is over, and only real teams get a tag. The photos: each is from a named page, has a free license or a named owner, three parts of the right shape and size, and a line on the credits page. How games pick them by **Guess from**. Then a game with photos on a game screen and a phone: his eyes, his lips and his face come one by one, no part is sent early and never where a photo is from, the i button is only there with the answer and opens the photo's page, a reload brings another photo, a game from before the photos goes on, and made-up parts are dropped. |
| `hawa-one-screen.js` | IPL HAWA around one screen, with the same checks as `contri-one-screen.js`. Also, with six players on a small laptop, two sizes of phone and a phone on its side, no text is cut off in the clues of any cricketer on the list. In the same windows with photos: the parts and the i button are in sight and large enough, nothing moves when a part comes, and every photo on the list shows. |
| `wifi.js` | Own devices on one Wi-Fi, with everything outside the network blocked: the link has this computer's address, players join by link and by typing the address and code, and two tabs of one browser are two players. A phone that loses its connection notices, and comes back to its seat. When the server stops in the middle of a game, every game waits for it and goes on by itself. An address that someone typed is refused when it's wrong, and otherwise used from then on, also when the server would guess another one. When an old one no longer answers, what someone is typing in its place stays. A page from a plain file server uses the rooms of the same-Wi-Fi server next to it. |
| `regressions.js` | Things that went wrong once or easily could: a save from Trivia Night keeps its players, keys and clocks, in a new room, a saved game whose questions or genre are gone starts over with the same players, Setup comes back to the same question, a reload in the middle of an answer doesn't stop the game, taking teams away while one of them is answering doesn't either, buzz keys never clash, with each other or with the numbers that pick an answer, a double click on **Continue the game** doesn't buzz, only the first of two buzzes counts, the choices, the scores and the clock all fit on a phone's bar, the newest clue, the choices, the bonus question and the answer are in sight on a phone, also when it is the one screen for everyone, upright or on its side, a finger that scrolls over a choice doesn't pick it, players are told when the game screen is gone, score cards stay compact, and the home screen never scrolls sideways from 320 to 1920 px |
| `room-rules.js` (the two room servers) | One scripted exchange, message by message, that must go the same way on Cloudflare and on the same-Wi-Fi server: joining, leaving, what is rebuilt and what is dropped, values that aren't what they should be, floods, a host key that doesn't match, and catching up after a quiet spell |
| `room-server.js` (the two room servers) | A connection with a different host key is turned away with code 4003. Fake game state sent by a player never reaches other players. A flood of messages is cut off. The host sees a second connection join under its team and then leave. A player who reconnects after a quiet spell gets the current screen. A server that misses the first request, is too busy for the second and slow to answer the third is waited for, on the game screen and on a player's page. A game that someone continues before there is a connection waits for it. |
| `lan-server.js` (the same-Wi-Fi server) | No browser. Which address it gives, tried on made-up network cards of Linux, macOS and Windows with Docker, virtual machines and VPNs. Only files in `site/` can be read, only this computer is told its address, and other websites are kept out. A flood ends that connection, and a phone that goes silent has left. `npm run lan` says where to go, notices that it's already running, and stops with Ctrl+C. |

Every test also fails on any page error. A suite runs a few tests at once and takes about 2 minutes. GitHub Actions runs all three on every push and pull request.

No suite touches the real public relays or the real Cloudflare network, and `wifi.js` uses this computer's own Wi-Fi address, not a second device. So after a change to any of that, try it with a real phone. After the first deploy, open the live site on a laptop and one phone and check the phone connects. As a phone buzzer it says "Connected". With own devices it shows the game, with a yellow warning only if the connection drops.

---

## Deploying

**Cloudflare through GitHub (recommended)**

One-time setup:
1. **GitHub:** put this project in a GitHub repository, with the default branch `main`.
2. **Cloudflare account:** create a free one. Open **Workers & Pages** once, so your `workers.dev` subdomain gets set up.
3. **API token:** in the Cloudflare dashboard, create an API token from the **Edit Cloudflare Workers** template, and copy your **Account ID**.
4. **Secrets:** in the GitHub repository, go to **Settings → Secrets and variables → Actions** and add two repository secrets, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

After that, every push to `main` runs all three test suites. If they pass, it deploys with `npx wrangler deploy` (see `.github/workflows/ci.yml`). The site goes live at `https://who-what.<your-subdomain>.workers.dev`. Until the secrets are added, the workflow still tests and just skips the deploy with a notice.

**Other ways to deploy**
- **Cloudflare's own GitHub connection:** connect the repository in Cloudflare (**Workers & Pages → Create → import a repository**) instead of adding secrets. It deploys every push, but without the test gate. Use one way or the other, not both.
- **From your computer:** run `npx wrangler login` once, then `npm run deploy`.
- **Custom domain:** add it to the Worker under **Settings → Domains & Routes** in the Cloudflare dashboard.

**Netlify (still works, with the public relays)**
Drag the **`site`** folder onto your site's **Deploys** page, or connect the repository (`netlify.toml` publishes `site`). Without the Worker, `/api/health` is not found, so the games use the public relays. Mind the free plan's 300 monthly credits: a production deploy costs about 15 and each GB of traffic about 20, and the site pauses when they run out.

The site has no secrets. The only secret is the Cloudflare API token, kept in GitHub.

---

## Decisions made so far

- **The same flow for every game** (December 2026): welcome screen in pictures, then Online or Local, setup, the game with Pause and Invite in the top bar, and the final scores with the same two buttons. Local is one screen or own devices. Before, only Cinephile, then called Trivia Night, had a welcome screen and a Pause button, and Math Battle could only be played on own devices.
- **Own devices on one Wi-Fi run on a small server of our own** (`npm run lan`), because a web page can't make phones talk to each other by itself. It uses the same room rules as Cloudflare, so the games don't know the difference. Its one dependency is `ws`, the usual WebSocket package for Node.
- **On one screen the app judges Math Battle too:** nobody taps who was right. Players buzz and type the answer, and the rules keep that fair (see [Math Battle](#math-battle)).
- **The fonts are in the project** instead of on Google Fonts, so games on the same Wi-Fi work without the internet.
- **Trivia Night became Cinephile** (December 2026): a movie quiz where whoever starts it picks the kinds of round and the genre. The four fixed rounds, the hero auction and the break are gone. The last version with the auction is `site/trivia/index.html` in commit `50746f4`, in case it should come back as a game of its own.
- **A star is an actor or actress** in Cinephile, because that's what the word means to a movie fan. The clues are about their work, with a well-known, friendly fact in between. Anime has no such stars, so there it's the characters.
- **Every genre has all its questions.** Hollywood was added to the first five, because most famous movies and lines belong to none of those. Nothing on the genre screen says "Coming soon".
- **The rounds always come in the same order,** whatever order they were picked in, so the cards on the setup screen, the top bar and the final table all agree.
- **No host** (December 2026): the app runs the game and gives the points. Spoken answers needed a person to judge them, so teams now pick from choices. That also removed undo, score adjustments, the answer key and jumping between rounds. The answer clock went from 5 to 10 seconds, because reading the choices takes time.
- **A games platform:** the site is now "Who What", a grid of games in the same comic style. The trivia game, now Cinephile, was the first playable one. Math Battle, Fact or Fake, Who Da Contri? and IPL HAWA followed in December 2026. Four more are placeholder cards.
- **Either Join button takes any room code.** The game they join decides what players see.
- **Always open on the home screen**, with "Continue your game" when one is in progress.
- **Cloudflare is the production host:** static files, one Durable Object per room, and later D1 for leaderboards, all on the free plan, deployed from GitHub after tests pass.
- **Public MQTT relays as the fallback** wherever the room server isn't available, using two at once for resilience. A small built-in client is used instead of the full mqtt.js library, so there's nothing extra to load.
- **Online players see the full game**, mirrored from the real views, with hidden information stripped before it's sent.
- **Renames:** "Marvel Trivia Night" became "Who What" with a genre picker, then Who What became the platform name with the game called "Trivia Night", and that is now "Cinephile".
- **Solo or up to 4 teams:** the 5 and 6 team options were removed in December 2026 and Solo was added.
- **Math Battle rewards the fastest player, not the fastest connection:** times come from each player's own screen, within limits. The game always makes new sums, so there is no question list to learn.
- **Fact or Fake comes with its statements:** its card used to promise a game where players write their own fakes. Ready-made ones are quicker to play and work for any number of players, also for one. Everyone who is right scores, so slow readers aren't left behind.
- **Who Da Contri? has real photos with free licenses** (December 2026), from Wikimedia Commons, with a credits page. They are in the project, so same-Wi-Fi play works without the internet. They are only cut and made smaller. Everyone who is right scores, because the clock already rewards who is early.
- **IPL HAWA began with text and team colors only** (December 2026): logos and photos of players belong to others, and three clues in text also work on any phone. The wrong names come from the teams, so nobody has to keep lists of them.
- **IPL HAWA shows photos too** (January 2027): his eyes, then his lips, then his face. A free photo from Wikimedia Commons comes first, even when a team has a better one, because it can go online right away. 65 of the 96 cricketers have one. A photo from elsewhere goes online only after its owner has said yes. A game of both asks for the cricketers without a photo in words. The i that leads to a photo's page waits for the answer, because that page gives him away.
- **Text and emoji only in Cinephile:** no movie frames, posters or photos, for copyright reasons.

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
5. **More questions and genres for Cinephile** (see [Content](#content-questions-and-genres)). Each genre has enough for two different games.
6. **Questions on the server:** send each clue only when it's shown, so answers aren't in the page source.
7. **Player names and stats:** buzzes, correct answers, fastest buzz, an MVP on the final screen.
8. **Lighter player page:** a separate small `player.html` for weak mobile signal, and save the site on phones after the first visit.
9. **Question editor** for hosts, with import and export.
10. **Next games on the platform:** pick one of the placeholder cards and build it.

---

## Known limits and caveats

- **Same-Wi-Fi play needs the Wi-Fi to let devices see each other.** Guest networks, and some in hotels, schools and offices, don't. A phone's hotspot does.
- **One screen, one keyboard:** cheap keyboards can miss a key when several are held down at once. Players' keys are spread out to make that rare.
- **The quick games are played on trust:** the room server stops players answering for each other, but nothing stops someone using a calculator or looking a claim up. In Math Battle, a tampered page could also claim a time up to 1.5 seconds faster than it was. And around one screen, Fact or Fake hides what you picked, but not which key your finger is on.
- **Public relays (fallback only):** no uptime guarantee, and anyone with the room code can read or fake game state there (which choice is right is only sent once the answer is shown). The Cloudflare room server fixes both, though anyone with a room code can still join as a player and see the game. Don't put private details in team names.
- **One device runs the game:** its state and its clocks live in the browser tab that started it. Keep that tab open and in front, because browsers slow down hidden tabs. If it closes, the game waits, and carries on when the same browser opens it again. Don't clear site data mid-game.
- **Guessing is possible:** with choices on screen, a team can guess. The 1-point cost and the lockout are what discourage it.
- **Network fairness in Cinephile:** buzzes are credited by arrival time at the page that runs the game, so the person playing there has a small head start (see [Roadmap](#roadmap) item 2).
- **IPL HAWA gets old:** players change teams every year, so its list needs a look after each season (see [IPL HAWA](#ipl-hawa)). Its name has a trademark in it, which is fine for game nights but not for a business.
- **Questions in the source:** The answers of Cinephile, Fact or Fake, Who Da Contri? and IPL HAWA are in the page source until content moves to a server. Math Battle makes its sums on the host's screen as the game starts.
- **claude.ai preview:** that copy can't reach any relay or room server, so phone buzzers and online play only work from the hosted site.
- **Fan project:** this is a fan-made game for private game nights, not affiliated with any studio or franchise.

---

## Conventions for changes

- **No build step:** plain JavaScript in one block. Keep it readable and don't minify.
- **State changes go through `commit()`** in Cinephile and `change()` in the quick games. Views are pure functions of `S` that return HTML strings.
- **No step may wait for a person** in Cinephile. Add new steps to `beat()`, and run `autopilot.js`.
- **Escape everything:** any text from players, team names or the relay goes through `esc()`. Colors go through `safeC()`.
- **Host-only handlers check `PHONE`.** Player pages may set `S` to the mirrored state, so host click, key and input handlers must return early when `PHONE` is true.
- **New fields in player messages:** also add them in `worker/room.mjs`. The room servers drop any field they don't know.
- **New player-facing data:** add it to `phoneState()`, and to `shownOf()` when it's about a question (in the quick games `gameState()`, through each game's `show` and `reveal`), never send hidden information, and validate it in `cleanMirror()` (in the quick games `readState()`, through `read`).
- **Run `npm test`, `npm run test:cf` and `npm run test:lan` after changes,** and add a test when you add a flow.
