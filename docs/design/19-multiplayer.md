# 19 · Playing together: the Sabha

Game: **RATHAYUGA — Rise of a Maharathi**. This is the first real version of play with other people, as in GTA Online:
several players in the same world at the same time, by the epic's own rules of conduct. Written 2026-12-22.

Code: `server/sabha/` (the server, Node, no dependencies), `preview/src/net/` (the game's side), the pause menu's
**Play together** panel. Tests: `cd server/sabha && npm test` (31 unit tests) and `preview/test_multi.mjs`
(the server run locally with three pages: two desktops and a phone).

**Nothing is deployed.** No server runs on the internet and no secret is in the repository. The owner decides where
it is hosted (section 6) and what the rules for names and behaviour are (section 7).

---

## 1. What players can do

| mode | what | where | the rule from the epic |
|---|---|---|---|
| Free roam | 2–8 players walk, ride and drive in the same Hastinapura; each sees the others' Sainiks with their names and kingdom colours; quick words (Namaste, Well fought, Follow me, Help me) | the whole map | — |
| Sabha | the meeting place where a room starts; contracts (co-op work) are taken here; **no fight in the Sabha** | the assembly hall's door (`sabha_hall`) | the assembly is a place of counsel, not of arms |
| Bout (duel) | one asks, the other accepts: **Sword, Mace, Spear or Wrestling**; in the arena it is a tournament bout that Drona judges | anywhere outside the Sabha; the arena for tournament bouts | dharma-yuddha (below) |
| Chariot race | line up behind the start line of the arena road, round the turning post and back; chariots race chariots, horses race horses | `arena_road` (start +250 m, post −250 m) | the tournament's display of chariot skill (Adi Parva) [EPIC], the course [DESIGN] |
| Archery | five arrows at the wooden bird on its pole, 34 m off; the eye scores 10 | the arena (`arena`) | Drona's test of the bird's eye (Adi Parva) [EPIC] |
| Co-op contracts | **Bandit raid** at the great banyan, **Escort the carts** from the arena to the ferry (two ambushes), **Guard the village** (the grain store at the festival ground, three waves) | taken at the Sabha; the team is everyone standing there | a bandit who throws down his weapon is spared and bound |

The players are **Sainiks of a kingdom** (Kuru, Panchala, Matsya, Yadava, Magadha, Gandhara, Madra, Kashi): the same
Sainik body as the story's hero, in their kingdom's banner colours (game/world/kingdoms.json). The story's named
heroes stay unique: a player cannot take their names (Arjuna, Bhima, Karna, Krishna … in English and Hindi). Drona and
Kripa appear as the judges' voices of the tournament and the Sabha.

### The rules of fair fight (dharma-yuddha), as the server enforces them

From the rules both sides agreed before Kurukshetra (Bhishma Parva, ch. 1) and the bouts of the epic:

| rule | how the server applies it | what happens when broken |
|---|---|---|
| A fight begins with a challenge and its acceptance | a blow at a player outside an accepted bout is refused (`no_bout`) | nothing lands |
| One fights one | a blow from a third player into a bout is refused (`adharma_one`) | nothing lands |
| No blow at the unarmed | in a weapon bout, a blow at one whose weapon is put away is refused (`adharma_unarmed`) | refused; both are told; the third such wrong loses the bout |
| No blow at the fallen, or at one who yields | the bout ends when one falls or yields; a blow after is refused (`adharma_fallen`, `adharma_yielded`) | the fallen rises after 4 s, spared |
| Like fights like | a rider may not strike a man on foot (`adharma_mount`); chariots race chariots | refused, counted |
| The mace: no blow below the navel | a mace blow struck while crouching is a foul (Shalya Parva: Bhima and Duryodhana) | the striker **loses** the bout at once |
| Wrestling is with bare hands | Wrestling (mallayuddha, Bhima and Jarasandha, Sabha Parva) allows fists and kicks only | — |
| Fighting stops at sunset | the room has its own day (12 hours of light in 24 minutes, the night in 6); at sunset every bout, race, archery and contract stops; no new one starts until sunrise | "The sun has set. Lay down arms." |
| Do not flee a bout | one who stays more than 60 m away for 10 s loses (`fled`) | — |
| Spare one who yields | a bandit whose prana falls to 25 throws down his weapon and kneels; a blow at him is refused and costs the striker 3 of his pay; standing by him binds him (+2 each to the team) | — |

## 2. How it works (the netcode)

- **Authoritative server.** The server holds each player's position, prana (in a bout or contract), the bouts, races,
  archery, the bandits and the room's purse. The page draws and predicts; the server decides.
- **Client prediction.** The page moves its own hero at once (no wait for the network) and sends its state ten times a
  second: position (world metres), facing, foot/horse/chariot, the weapon and whether it is drawn, guard, crouch, the
  move being shown.
- **Server validation (anti-cheat).**
  - *Moves:* a movement budget that fills at 125 % of the fastest legal speed (+0.5 m/s) for the mount reported (on
    foot 7 m/s, horse 12.2, chariot 11.1) and holds 1.5 s of it, so a late, bunched update passes and a speed hack does
    not. A refused move is answered with the true position (`fix`); the page puts the hero back (reconciliation).
    In a race the rate is the mount's own (×1.02): each refusal costs a second, the sixth puts the rider out.
  - *Blows:* the server checks the target is in reach (the weapon's reach + 1.2 m for lag), in front (75°), the weapon's
    pace (no faster than 70 % of a light strike), then the rules above, and computes the damage itself from its own
    weapon table (a page's "damage" is ignored). A guard that faces the blow takes a fifth of it, but holding the
    guard costs breath on the server (30 a second, back at 20; out of breath it breaks until 40), and a blow lowers the
    striker's own guard for 0.6 s: a page that always says "I block" is beaten (doc 21 Q2). A blow is refused when
    both pages see a wall between the two (each page says, twice a second, which players within 4 m stand behind a
    wall); when only the struck one's page sees it, the blow lands and is counted against the striker for the room's
    maker (doc 21 Q8: the server has no walls of its own yet).
  - *Arrows:* the page sends where the arrow left and its velocity; the server checks the bow hand is where the player
    is, the speed is a bow's (≤ 43 m/s), the pace (1.2 s), the shooting line, and flies the arrow itself (gravity) to
    score it.
  - *Race:* the turning post (within 20 m) and the line are seen by the server between two accepted positions; the
    finish time is the server's clock at the crossing. All pages get the same order.
  - *Money:* only the room pays (race, archery, tournament bouts, contracts); a page cannot claim money (any such
    message is refused and counted) and can give another player only what the room paid it.
- **Interpolation.** The others are drawn 120 ms in the past between two snapshots (10 a second), and at most 250 ms
  past the last one; their strikes, guards and rolls use the hero's own body moves (`body.js MOVES`).
- **Rates and limits.** 40 messages a second per page (a burst of 80; a page far over it is closed), 20 state updates
  a second counted, 4 KB per message, 12 pages per address, 20 joins and 6 new rooms per address a minute, 8 players a
  room, 200 rooms a server, a page silent for 120 s is let go.
- **A dropped line (doc 21 Q6).** A page that loses its connection without pressing Leave keeps its place for
  2 minutes: its position, prana, purse, wins and its place in a contract's team (out of the others' sight
  meanwhile; a bout stops with no winner; a race or the archery goes on without it). The page tries again every 2 s
  with the room's code and the secret token its welcome gave it (18 random bytes, only ever sent to that page), and is
  put back where it was. A page that left, or was sent away, cannot come back with its token.
- **A leaver holds no one up (doc 21 Q7).** When a racer or an archer leaves or drops, the race or the archery ends at
  once if everyone left in it is done, and a lobby begins if everyone left is ready.
- **Pestering (doc 21 Q4).** 30 s between two challenges to the same player; "Do not disturb" (Play together panel)
  refuses all bouts; the room's maker (then the longest there) can **Send away** a player: he is closed out and his
  address may not join that room again.
- **Rooms and codes.** Five characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no 0/O, 1/I/L: easy to read aloud):
  28.6 million codes, and 20 tries a minute from one address. An empty room is removed after a minute. No host
  migration is needed: the server is the host.
- **Privacy.** No account. A player is a random id (12 hex) and the name he types, only while his page is connected.
  Nothing is written to disk; addresses are held in memory only for the rate limits, never logged. The page keeps the
  last name, kingdom, server and code on the device (localStorage).
- **Names.** 2–16 letters (Latin or Devanagari), digits, space, `.`, `'`, `-`; hidden characters removed; a simple
  filter of rude words in English, Hindi and Hinglish (with leet spelling folded) and the story's heroes' names; whole
  words only for the short ones (so "Assam", "Shitala", "Scunthorpe" pass). Free text chat is **not** offered: only the
  quick words, so there is nothing to moderate.

Protocol version 1, JSON over WebSocket at `/sabha`. Page → server: `make`, `join`, `st`, `hit`, `shoot`, `duel`,
`answer`, `yield`, `race`, `archery`, `go`, `quit`, `contract`, `join_contract`, `bind`, `raise`, `say`, `give`, `travel`,
`dnd`, `send_away`, `rejoin`, `ping`, `leave`. Server → page: `welcome`, `snap`, `ev` (events), `fix`, `no` (a refusal with its reason), `pong`.

## 3. Playing

1. Pause → **Play together**. Your name (the player profile's name), your kingdom, the server (empty: the server that
   served the page).
2. **New room** gives a code (e.g. `K7Q2M`); friends press **Join** with it. Everyone arrives at the Sabha. The story
   waits: a mission in progress is left (it can be started again).
3. Pause → Play together again for: Go to (Sabha, Arena, Race road, School), Bout (pick a player, then the weapon),
   Race, Archery, Work (three contracts), Say (quick words), Leave. In play the small HUD shows the room's code and the
   room's hour, the prana bars in a bout or contract, the race countdown, the arrows left, and the buttons that matter
   now (Accept/Decline, Yield, Ready, Bind, Raise him).

## 4. Hosting the server

The server is one Node file tree with no dependencies (`server/sabha/`), Node 20 or later.

```
node server/sabha/server.js                           # this computer only (127.0.0.1:8787)
HOST=0.0.0.0 node server/sabha/server.js              # the home Wi-Fi / a hotspot too
HOST=0.0.0.0 SITE_DIR=preview/site node server/sabha/server.js   # and the game's page at http://<this computer>:8787/
```
Env: `PORT` (8787), `HOST`, `SITE_DIR`, `ALLOW_ORIGINS` (a comma list of page origins allowed to connect, e.g.
`https://appassets.androidplatform.net`), `SABHA_DEV=1` (tests only: lets a page set the room's clock; never on a
public server). `GET /health` answers `{ ok, rooms, players }`.

**LAN / hotspot play (works today).** One laptop on the Wi-Fi (or on a phone's hotspot) runs the server with
`HOST=0.0.0.0`. Phones join by typing the laptop's address (e.g. `192.168.43.10:8787`) in the Server box, then the
code. With `SITE_DIR` the phones can even play in Chrome without the app. The Android app allows this: its page may
open a WebSocket to a plain `ws://` address (mixed content allowed for WebSockets only; every other request to another
host is still blocked) and `usesCleartextTraffic` is on.

**One phone as the host: not in this version.** A WebView page cannot open a listening socket. Hosting on a phone
would need the server written again in Java inside the app (a small WebSocket server on the hotspot address, the room
rules ported or run in a second, headless WebView talking to the native socket). That is about 1–2 weeks of work and
doubles the rules to keep in step; the laptop or a VPS does the same job today. Owner decision (section 7).

**On the internet.** The app's page is https, so an internet server must be `wss://` (TLS): a domain name and a free
Let's Encrypt certificate, e.g. Caddy in front of the server:

```
play.example.org {
    reverse_proxy /sabha 127.0.0.1:8787
}
```
(with the server on `HOST=127.0.0.1`). Run it as a service (systemd `Restart=always`). Players type `play.example.org`.

### What it costs (approximate, December 2026 — check the provider's page before buying)

| option | cost | fits |
|---|---|---|
| A laptop at home (LAN only) | free | friends in one house or on one hotspot |
| Oracle Cloud "Always Free" ARM VM | free (needs a card to sign up; may reclaim idle machines) | a test server, tens of players |
| Google Cloud e2-micro (free in some US regions) | free tier; traffic beyond the free 1 GB/month is paid | a test server, a few players (far from India: ~250 ms) |
| Small VPS: Hetzner CX22, DigitalOcean/Vultr/Linode basic (1–2 vCPU, 1–2 GB) | about US$4–7 a month | **recommended start**: one Node process holds ~200 rooms; pick a region near the players (Mumbai/Bangalore/Singapore) |
| Render / Railway / Fly.io app hosting | free tiers sleep or are gone; ~US$5 a month for an always-on one | fine if the owner prefers not to run a machine |

Traffic: a player gets ~7 KB/s in a full room (snapshots of 8 players, 10 a second) and sends ~1.5 KB/s: about
25 MB an hour per player. 100 players playing two hours a day ≈ 150 GB a month, inside the traffic every VPS above
includes (1–20 TB). CPU: the room step is light (20 steps a second, a few bandits); one vCPU is plenty for the start.

## 5. Tests

- `cd server/sabha && node --test`: names (rude, story, leet, Scunthorpe), codes, the maths; a room step by step (the
  start at the Sabha, the speed budget and a 40 m/s hack, travel, a bout with reach/facing/pace/block, every
  dharma-yuddha rule, the mace foul, wrestling, sunset, fleeing, the race's post and line and finish order, the false
  start, a race cheat put out, archery scoring and its refusals, a raid with a yield spared and bound and the pay, the
  room's purse, the escort's carts); the server over sockets (make/join by code, snapshots and acks, wrong code, old
  page, rude or story name, full room, a flood closed, an unmasked or oversized frame, too many pages from one address,
  an origin not allowed, a path outside the page, the dev clock off).
- `preview/test_multi.mjs` (CI key `multi` in systems.yml): the server here serving the page; three pages (desktop,
  phone 800 × 360 by touch, a third desktop): join by taps, see each other move, a bout with the rules enforced (a blow
  at the unarmed, a third player's blow), a win on every page, a bout stopped by sunset, a speed hack put back, a fake
  blow and a money claim refused, the race's one order on all pages with a cheat put out, archery scored by the
  server, a bandit raid begun at the Sabha.

## 6. What the owner must decide

1. **Hosting.** LAN only for now (free), or a small VPS near India (~US$5/month) with a domain for `wss://`. Who runs
   it, who can restart it. Nothing is deployed until the owner says so.
2. **Moderation.** Today: no free chat (quick words only), a name filter, the story's names reserved. To decide: a
   longer word list (and who keeps it), a way to report a player, a mute/kick by the room's maker, bans by device.
   Free chat would need moderation and is not recommended for a game played by young people.
3. **Privacy.** Today no account and no stored data. To decide before a public server: a short privacy note in the
   app ("Play together sends your chosen name and your moves to the server you choose; nothing is kept"), the Play
   Store's Data safety form (the name and gameplay are sent, not stored), whether to log anything (we suggest only
   counts). Children: no chat, no personal data — keep it so.
4. **Phone hosting.** Whether to spend 1–2 weeks on a phone-as-host build (section 4).
5. **Rewards.** Room pay is added to the player's own purse (race 4/2/1, archery 4, a tournament bout 3, contracts
   6–9 + 2 a captive). The single-player purse is on the device and can be changed by a cheater on his own phone; a
   shared economy between players (trading, wagers) would need server-kept accounts first.
6. **Region and size.** 8 players a room is set for phones; 16 is possible on desktops later.

## 7. Next steps (not in this version)

- Players' own horses and chariots drawn for the others (today a rider is drawn standing at the horse's place, his
  mount reported as "horse"); the race then shows the chariots.
- Lock-on onto a player in a bout (today a blow goes to the foe in reach in front).
- Contracts that use the story's places further away (Kurukshetra, Varanavata) once the big map is in.
- A vote of the room to send a player away (today only the room's maker can).
- The town's wall boxes on the server, so a blow through a wall is refused even when one page lies.
