# Round 1: horses, chariots, elephants

Played on the phone page with touches (800x360, 640x360), one to two pictures a second on the test machine.
A stops the player, B looks or feels broken, C is small. "Check" names the part of `preview/test_rides.mjs`
(`RIDES_ONLY=ways` or `RIDES_ONLY=fight`).

| No | How bad | What a player sees | How to repeat | State |
|---|---|---|---|---|
| 1 | A | The chariot turned in a lane: the horses stand in the wall, then it drives through a house | Lane at 8.810, 9.640, full stick to the side | repaired, check (ways) |
| 2 | A | On or beside his horse next to the man who gives a mission the button says only Mount or Get off | Ride to a mission giver, get off | repaired, check (ways) |
| 3 | B | A scene begins while he rides: the horse trots on 26 m, the camera looks at the rider's back | Start a mission while trotting | repaired, check (ways) |
| 4 | B | The horse stops dead at every tree and well | Canter at a lone tree | goes round it, check (ways) |
| 5 | B | He rides through other horses, ox carts and his own chariot | Canter at a chariot standing across | goes round, check (ways) |
| 6 | B | The called horse jumps before his eyes, comes through houses, or stands in the house below his roof | Whistle in a lane | repaired, check (ways) |
| 7 | B | The called horse stands for good before a gap where only a man gets through, or in the ring of a cart | Whistle in the lane at 8.810, 9.640, horse 45 m east | repaired, check (ways) |
| 8 | B | Horse or chariot stands with its nose to a wall and no button brings it back | Ride into a corner | Slower at a halt or stick pulled back: it steps back, check (ways) |
| 9 | B | Getting off beside a wall sets him behind the wall | Get off along a wall | repaired, check (ways) |
| 10 | B | The story puts him elsewhere while he rides: he is drawn back to the horse | Retry while riding | repaired, check (ways) |
| 11 | B | Beaten in the saddle or on foot he only flinches | Prana to 0 on the horse | a real fall, the horse steps away, check (fight) |
| 12 | B | In lanes the camera hangs over the eaves: thatch, no rider | Ride along a narrow lane | repaired (`main.js`), check (test_doc21 LANE). Left: straight across a lane whose eave is 1.1 m from the horse it still hides him |
| 13 | C | The whistle in the water says "Horse too far"; no word at deep water | Whistle in the river, ride in deep | two words added, no check |
| 14 | C | Under a low porch roof the rider is hidden | Ride under a porch | open |
| 15 | B | On foot, pressed with the stick against a wall at his side: the camera sits 0.7 m off and he is not drawn, an empty lane | 8.810, 9.638, stick right and down for 3 s | repaired: the camera comes round to the open side (`camclear.js` WallSwing), looked at, check (test_doc21 CAM) |
| 16 | B | Phone held upright: the top buttons lie on each other, the line "Next: ..." on the small map | Turn the phone upright | the buttons repaired (a column at the left edge), looked at, check (test_doc21 UP); the line "Next: ..." was not touched, the game is played sideways |
| 17 | C | The name label lies under the subtitle | A scene beside a speaker | repaired: ui/label_declutter.js keeps names off the words being spoken, from the first frame of a line; test_labels.mjs |

## Tried and good

- Whistle on open ground, in a lane, in the ford, in a yard, on a roof (the horse waits below).
- All paces up and down, the brake; the gate and the bazaar at a canter; the crowd at a trot; out of the west gate.
- Night; the phone turned and back; fields and slopes at a canter; swimming beside the horse.
- Theft of a horse and of an ox cart in a lane (owner, shouts, watch, the owner fetches it); the cart turned and driven back.
- Save and load on the horse; quitting, failing and trying again a mission in the saddle; the bows carried on the horse.
- The elephant: up, down, along a lane, turned in a lane, held by the walls.
- Another page in front for 6 s while he rides: he rides on, nothing jumps (the test browser does not really hide the page).

## Not tried

- A passenger on the chariot by hand; the computer's picture size; a chariot tipping over (the game has no tipping).
- Bridges and a jump on horseback: the game has neither (doc 04: fords and ferries).
