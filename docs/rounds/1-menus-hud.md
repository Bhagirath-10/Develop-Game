# Round 1: menus, HUD, text in English and Hindi, small phones, controller

Played as a first-time player at 640x360, 740x360 with a camera cut-out, 800x360 and 915x412 by touch, then on a desktop
with keys and mouse, then with a controller; English first, then Hindi. Bad: A stops the player, B looks or feels
broken, C small. Pictures are the tester's and are not in the repository.

| # | Bad | What a player sees | How to repeat | Picture | State |
|---|---|---|---|---|---|
| 1 | B | Continue / Load puts the settings of the old save back (text size, difficulty, large text) | change a setting on the title, Continue | se1, se4 | repaired, 636158d: settings belong to the player, never to a save |
| 2 | B | All menus ignore the cut-out: Back and the first 44 px of every list lie under it | 740x360 with a safe area of 44 px | no_journal, no_settings | repaired, 636158d |
| 3 | B | Pause and main menu rows 24 to 31 px high, Back and the setting arrows 30 px | 640x360, pause | q1, b5 | repaired, 636158d: 44 px rows, the list scrolls and says so |
| 4 | B | Chapters: text runs into the list, "Start the story" cut by the edge | 640x360, Chapters | c1, hk4 | repaired, 636158d: side by side, the button under the text |
| 5 | B | The goal and its metres cannot be read on a white sky or in its own beam of light | any walk by day | o1, K1 | repaired, 636158d: a dark plate |
| 6 | B | Name tags on each other, cut at the screen's edge, on the bars and the map | the school range | w1, z0, p1 | repaired, 8e876f0, fffed66, back on the joined state after 9d94257: the common rule (label_declutter.js), and a tag stays whole inside the screen, off the bars, the map, the buttons and the goal's line |
| 7 | B | The last night of the war: townspeople walk through the fight, "The sun is up. So are you!" | New game | n16, hn6 | repaired, 636158d: no townspeople there; at night nobody speaks of the day |
| 8 | B | The lock ring covers the first lesson's words | the opening's fight | hn4, hn8 | repaired, 636158d: the ring goes under the words |
| 9 | B | A speech bubble reads through the shop panel | shop while people talk | hj6 | repaired, 636158d |
| 10 | B | No storage (private window): Hindi chosen first, the game runs in English | block storage, New game | ns1 to ns3 | repaired, 636158d |
| 11 | B | Hindi: "Rise of a Maharathi", HASTINAPURA on the map; "का मैदान के पास" | Hindi | hk3, hi_map, op10 | repaired, 636158d |
| 12 | B | The title runs into the player button at 640; Reset wipes everything unasked, language too; "Yes" is ready when a player is deleted | title with a save; Settings; Players | hk2, d3 | repaired, 636158d |
| 13 | C | "You are the Sainik" covers the hero and two buttons | first mission | op11 | repaired, 636158d: on the left |
| 14 | B | "Continue" on the golden button is pale on gold | title with a save | hk2 | repaired, 636158d |
| 15 | B | With a controller the opening's fight says "Click to strike"; neither keys nor a controller can skip it | controller, New game | gp4 | repaired, 636158d |
| 16 | C | The HUD setting's note tells of "Fade" whatever is chosen | Settings, HUD | f2 | repaired, 636158d |
| 17 | C | The town's own mark lies on its name on the map ("HAST_PURA") | map at 640 | w8_map | repaired, 636158d |
| 20 | C | Load: "To a file" comes first, "No saves yet." is glued under it; a save's title is cut | Load without a save | c3, gp2 | repaired, e2b0fcc |
| 21 | C | The journal opens in its middle; "Tales that close" is a heading with nothing under it; the tab "Your path" looks chosen all the time | pause, Journal | r2, q_j | repaired, 9e333fd, e2b0fcc |
| 22 | C | Journey shows 0 nishka with 80 krishnala in the purse | Journey | op | repaired, e2b0fcc: one decimal |
| 23 | C | Controls page names "Leaf button", "View button", which stand under the three dots on a phone | pause, Controls | q_ctl | repaired, 9e333fd |
| 24 | C | The news of a mission and the hero's card lie on each other | skip the opening at once | k1 | repaired, 9e333fd: the hero's card waits |
| 25 | C | Letters: the tabs jump up when the list is longer; a tap at a tab's old place shuts the panel | Letters, Contacts, then Tasks | e1 to e3 | repaired, 031f2a0: the panel hangs from the top, tabs 44 px |
| 26 | B | A phone set to 200 % text: "Jum", "Sne" on the touch buttons (menus stay usable) | Android's largest font | z1 | repaired, 06a99d3: the page's sizes hold; from 1.15 on a new player starts with large text |
| 27 | C | The journal and a tip speak of the "gold letter", on the map the first story letter is white; "500 m" in Hindi | Journal, Map | A_map, B_map | repaired, fffed66 |
| 18 | B | Touch buttons (another task): the bag moves left when food appears, a tap at its old place eats the food | get food | F5, E1 | given on |
| 19 | C | Touch buttons (another task): the size panel covers the button being edited | Settings, Touch layout | h1 | given on |

## Small things still open (C)

- Sliders are 40 px high to the finger, not 44; the map's tools 40.
- A dawn guard duty "Watch here till dawn" is offered by day.
- "Copper s...", "Work: Archery Contest at the..." are cut on a 640 px phone.
- Words nobody explains: Patra, Kirti, Padati, muhurta; 100 krishnala = 1 nishka is told nowhere.
- Hindi mixes "छुओ" and "छुएँ"; the marks on the map carry Latin letters in Hindi too.
- The fail card's "Quit" leaves the mission, not the game. Fame still rises a little after a failed mission.

## Not played

Elephant and boat (the test page here has no models for them), a great choice, two tasks with a count-down, HUD size
150 %, Compass mode in Hindi, saves to a file and back.

## Tried and good

Loading screen, first launch, title, Journey, Credits, Players; settings act at once; the touch layout editor; the
mission's start, dialogue, fail and complete cards; pause and resume, a double tap on pause; leaving the page and coming
back; a tap on the pause place in a scene of the opening; a thumb on the stick while the bag opens; map: pan, pinch, mark, route; letters, tasks, friends; bag, weapon wheel,
whistle, first person, gestures; horse and chariot; shop: buy, sell, haggle; bow, sneaking; wanted and caught; the four
small games in both languages at 640x360; save and load; menus with keys and with a controller; no page errors.

The checks: `preview/test_menus.mjs` (a phone with a cut-out, a browser without storage, a controller),
`preview/test_labels.mjs` (names, Hindi grammar, night greetings; no browser).
