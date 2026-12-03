import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import gen_boards as G   # reuses HEAD/TAIL/title/field/write (re-writes the four text boards too)
_B = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blobs.json')
BL = json.load(open(_B)) if os.path.exists(_B) else {}
def img(k): return BL.get(k, 'LOCAL:' + k)
LBL, title, field, write, SEL = G.LBL, G.title, G.field, G.write, G.SEL
SH = "text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9)"

# ------------------------------------------------------------------ city from the air
FACTS = [('Moat, earth bank, four gates', 'Plan from the Arthashastra'), ('Timber towers on the wall', 'Megasthenes on Pataliputra'), ('Barrel roofs and gate arches', 'Reliefs at Sanchi and Bharhut'), ('Mud, reed and thatch houses', 'Hastinapura dig, 1950-52')]
body = f'''<img src="{img('air')}" alt="3D render from the air: a walled city of thatched mud houses inside a square moat, palace compound at the back, fields and trees around, a wide river behind" style="position: absolute; left: 0; top: 0; width: 1280px; height: 720px; object-fit: cover">
<div aria-hidden="true" style="position: absolute; left: 0; top: 0; width: 1280px; height: 230px; background: linear-gradient(180deg, rgba(11, 13, 16, 0.82), rgba(11, 13, 16, 0))"></div>
<div aria-hidden="true" style="position: absolute; left: 0; bottom: 0; width: 1280px; height: 200px; background: linear-gradient(0deg, rgba(11, 13, 16, 0.88), rgba(11, 13, 16, 0))"></div>
<div style="position: absolute; left: 40px; top: 34px; {SH}">
<div style="font-size: 12px; font-weight: 600; letter-spacing: 3px; text-transform: uppercase; color: #E6BE6A">Capital of the Kurus · west bank of the Ganga</div>
<h1 style="margin: 8px 0 0; font-family: 'Cinzel', serif; font-weight: 700; font-size: 54px; line-height: 60px; letter-spacing: 8px">HASTINAPURA</h1>
<div style="margin-top: 6px; font-size: 15px; line-height: 22px; color: #E4DFD5">The first city of the game. You can walk every street.</div>
</div>
<div style="position: absolute; left: 40px; right: 40px; bottom: 30px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px">
''' + ''.join(f'''<div style="border-top: 1px solid rgba(242, 238, 230, 0.6); padding-top: 10px; {SH}">
<div style="font-size: 15px; font-weight: 600; line-height: 20px">{a}</div>
<div style="margin-top: 3px; font-size: 12px; line-height: 17px; color: #C9C4BA">{b}</div>
</div>
''' for a, b in FACTS) + '''</div>
<div style="position: absolute; right: 40px; top: 40px; font-size: 12px; letter-spacing: 2px; text-transform: uppercase; color: #C9C4BA; ''' + SH + '''">3D render · our own model · not final art</div>
'''
write('CityAir.dc.html', 'Hastinapura from the air', body, 'return {};')

# ------------------------------------------------------------------ street play screen (HUD copied from the Play board)
play = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'project', 'Play.dc.html')).read()   # the HUD comes from the Play screen
a = play.index('<div aria-hidden="true" style="position: absolute; left: 0; top: 0; width: 1280px; height: 150px'); b = play.index('</x-dc>')
hud = play[a:b]
hud = hud[:hud.rindex('</div>')]   # drop the wrapper close: write() adds it
for x, y in (('The Missing Grain', 'Courier work'), ('Follow the cart to the east gate', 'Message for the palace'), ('240 m', '310 m · say it word for word'),
             ('Mini-map: mission marker to the north-east', 'Mini-map: mission marker to the north'), ('<path d="M118 20 L126 28 L118 36 L110 28z" fill="#D8A84A"/>', '<path d="M75 8 L83 16 L75 24 L67 16z" fill="#D8A84A"/>'),
             ('Guard alert 2 of 5', 'Guard alert 0 of 5'), ('<g fill="#E2603A"><path d="M7 0 L14 7 L7 14 L0 7z"/><path d="M28 0 L35 7 L28 14 L21 7z"/></g>', '<g fill="none" stroke="#F2EEE6" stroke-opacity="0.7"><path d="M7 1 L13 7 L7 13 L1 7z"/><path d="M28 1 L34 7 L28 13 L22 7z"/></g>'),
             ('Compass: heading north, mission to the north-east', 'Compass: heading north, mission ahead')):
    assert x in hud, x; hud = hud.replace(x, y)
for x, y in (('left: 236px; bottom: 112px; width: 240px', 'left: 222px; bottom: 112px; width: 162px'), ('left: 236px; bottom: 44px; width: 240px', 'left: 222px; bottom: 44px; width: 162px'), ('<div style="width: 64px; height: 3px; background: rgba(242, 238, 230, 0.25)">', '<div style="width: 44px; height: 3px; background: rgba(242, 238, 230, 0.25)">')):
    assert x in hud, x; hud = hud.replace(x, y)
body = f'''<img src="{img('street')}" alt="3D render at street level: the hero, bow on his back, walks up the royal road of Hastinapura in the late sun; townspeople, merchants and guards, an ox cart loaded with sacks, clay pots, shade trees and marigold garlands across the street, the palace ahead" style="position: absolute; left: 0; top: 0; width: 1280px; height: 720px; object-fit: cover">
''' + hud + f'''<div style="position: absolute; left: 520px; bottom: 44px; width: 420px; {SH}">
<div style="font-size: 11px; font-weight: 600; letter-spacing: 2px; text-transform: uppercase; color: #E6BE6A">Royal road · Hastinapura</div>
<div style="margin-top: 3px; font-size: 13px; line-height: 18px; color: #E4DFD5">Market stalls open at sunrise. Talk to a stall keeper to trade.</div>
</div>
'''
write('CityStreet.dc.html', 'In the street', body, 'return {};')

# ------------------------------------------------------------------ city map
K = 880 / 1280.0; MX, MY = 32, 76
def pos(X, Y): return (640 + (X - 60) * 1.6) * K + MX, (360 - Y * 1.6) * K + MY
PINS = [
 ('Raja-nivesana', 'Royal palace', 0, 131, "Walled compound north of the centre. Inside are the king's house, the queens' house, the treasury, the stables and a lotus pool.", 'Guard duty. Courier runs for the chamberlain.', 'Kuru court', 'Placing the palace north of the centre follows the Arthashastra, a later book.'),
 ('Sabha', 'Assembly hall', 0, 78, 'The king sits here with the elders and the heads of families. The great dice match of chapter 10 is played in this hall.', 'Doorkeeper. Hall guard.', 'Kuru court', 'Epic (Sabha Parva). Vedic texts name the sabha and the samiti.'),
 ('Aksha-shala', 'Dice hall', -52, 67, 'Men gamble here with brown vibhitaka nuts under the eye of the keeper of the dice.', 'Dice. Watching players for the chamberlain.', 'The keeper of the dice (akshavapa)', "Vedic: the gambler's hymn, Rigveda 10.34, and the akshavapa among the court offices."),
 ('Ashva-shala', 'Royal stables', 52, 66, 'Horses from the north-west, chariot sheds and the elephant yard.', 'Horse-keeper. Chariot driver.', 'The sutas', 'Epic. No stirrups and no saddles with frames in this age.'),
 ('Apana', 'Market road', 105, 0, 'Open stalls line the royal road from the crossing to the river gate: grain, cloth, pots, oil, salt and copper.', "Escort the king's share. Carry loads. Barter.", 'Stall keepers and craft families', 'Trade is by barter, cattle and gold by weight. Coins did not exist yet.'),
 ('Yajna-bhumi', 'Fire-altar ground', -107, -35, 'An open ground with a brick fire altar built in the shape of a bird, and three hearths. Rites are done in the open.', 'Bring firewood and butter. Guard a royal rite.', 'The royal priest (purohita)', 'Vedic texts describe the bird-shaped altar. There are no temples and no idols in this age.'),
 ('Ranga-bhumi', 'Arena', 106, -93, 'A sand ring with timber stands. Wrestling bouts, and the display of arms of chapter 2.', 'Wrestler. Crowd guard.', 'The arena master', 'Epic (Adi Parva: the display of arms. Virata Parva: the wrestling festival).'),
 ('Rathakara and karmara', 'Chariot-makers and smiths', -107, -93, 'Yards where wheels, axles and bows are made, and forges for copper and the new metal, iron.', 'Chariot-maker. Smith.', 'Craft families', 'Vedic texts honour the rathakara. Iron points were found in the Hastinapura dig.'),
 ('Kulala and tantuvaya', 'Potters and weavers', 176, -93, 'Kilns for the fine grey painted pottery of this age, and looms for cotton and wool.', 'Carry clay and fuel. Deliver cloth.', 'Craft families', 'Archaeology: Painted Grey Ware. Organised guilds are attested only later.'),
 ('Suta-vasa', 'Quarter of the sutas', -176, -35, 'Homes of the charioteer-bards who drive, sing the deeds of kings and carry news.', 'Learn to drive. Hear news and rumours.', 'The sutas', 'Epic: Sanjaya, and Adhiratha who raised Karna.'),
 ('Dakshina-dvara', 'South gate', 0, -180, 'The main gate: two towers, a guard room above the passage, and a bridge over the moat. The city has four gates.', 'Gate guard. Night watch on the wall.', 'The army commander (senani)', 'Gate form from the Sanchi and Bharhut reliefs, about 100 BCE.'),
 ('Ganga-dvara', 'River gate', 210, 0, 'The east gate. The market road runs out through it to the river steps.', "Gate guard. Checking carts.", 'The army commander (senani)', 'Game layout.'),
 ('Tirtha', 'River steps', 325, 0, 'Brick steps down to the Ganga. Ferries, fishing boats and bathing at dawn.', 'Ferryman. Unloading boats.', 'The head boatman', 'A flood of the Ganga ended the old town: the dig found the flood layer.'),
 ('Astra-shala', 'School of arms', -300, 120, 'Outside the walls, in the trees. Drona trains the princes here with bow, mace, sword and chariot.', 'Set targets, carry arrows, then train.', 'Drona and Kripa', 'Epic (Adi Parva).'),
 ('Go-shtha', 'Cattle pens', -282, -130, 'The herds of the city are kept outside the walls. Cattle are the main wealth, and raiders want them.', 'Cattle guard. Ride after raiders.', 'The cattle overseer', 'Epic: the cattle expedition (Vana Parva) and the raids on Matsya.'),
 ('Shmashana', 'Cremation ground', 282, -205, 'Outside the walls and down the wind from the city, near the river.', 'Carry wood. Some night missions start here.', 'The keepers of the ground', 'Placing it outside the walls follows the Arthashastra, a later book.'),
]
pins = []
for i, p in enumerate(PINS):
    l, t = pos(p[2], p[3]); pins.append(dict(n=i + 1, sk=p[0], en=p[1], l='%dpx' % round(l - 13), t='%dpx' % round(t - 13), what=p[4], work=p[5], who=p[6], src=p[7]))
body = title('HASTINAPURA', 'City map · north is up · click a number') + f'''<div style="position: absolute; left: {MX}px; top: {MY}px; width: 880px; height: 495px; overflow: hidden; border: 1px solid rgba(242, 238, 230, 0.35)">
<img src="{img('map')}" alt="Top-down 3D render of the city: square moat and wall, street grid, palace compound in the north, round arena in the south-east, the river on the right" style="position: absolute; left: 0; top: 0; width: 880px; height: 495px">
</div>
<sc-for list="{{{{pins}}}}" as="p" hint-placeholder-count="16">
<button onClick="{{{{ p.pick }}}}" aria-pressed="{{{{ p.pressed }}}}" aria-label="{{{{ p.label }}}}" style="position: absolute; left: {{{{ p.l }}}}; top: {{{{ p.t }}}}; width: 26px; height: 26px; padding: 0; border-radius: 50%; border: {{{{ p.border }}}}; background: {{{{ p.bg }}}}; color: {{{{ p.col }}}}; font-size: 12px; font-weight: 600; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.7)">{{{{ p.n }}}}</button>
</sc-for>
<div style="position: absolute; left: {MX}px; top: 584px; width: 880px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px">
<div style="border-top: 1px solid rgba(242, 238, 230, 0.25); padding-top: 8px"><div style="{LBL}">Size</div><div style="margin-top: 3px; font-size: 13px; line-height: 19px; color: #E4DFD5">About 420 by 360 m inside the wall. Moat, earth bank faced with brick, four gates.</div></div>
<div style="border-top: 1px solid rgba(242, 238, 230, 0.25); padding-top: 8px"><div style="{LBL}">What the dig found</div><div style="margin-top: 3px; font-size: 13px; line-height: 19px; color: #E4DFD5">The real town of this age had houses of mud and reed, not stone. The game city is larger than the real one.</div></div>
<div style="border-top: 1px solid rgba(242, 238, 230, 0.25); padding-top: 8px"><div style="{LBL}">Left out on purpose</div><div style="margin-top: 3px; font-size: 13px; line-height: 19px; color: #E4DFD5">No temples, no idols, no coins, no written signs. They came centuries later.</div></div>
</div>
<div style="position: absolute; left: 944px; top: 76px; width: 304px; display: flex; flex-direction: column; gap: 12px">
<div>
<div style="font-size: 12px; font-weight: 600; letter-spacing: 2px; text-transform: uppercase; color: #D8A84A">{{{{ n }}}} · {{{{ sk }}}}</div>
<h2 style="margin: 6px 0 0; font-family: 'Cinzel', serif; font-weight: 700; font-size: 26px; line-height: 32px; letter-spacing: 1px">{{{{ en }}}}</h2>
</div>
<p style="margin: 0; font-size: 15px; line-height: 23px; color: #E4DFD5">{{{{ what }}}}</p>
{field('Work here', 'work', 14)}
{field('Who runs it', 'who', 14)}
<div style="border: 1px solid rgba(242, 238, 230, 0.3); border-radius: 4px; padding: 10px 12px; background: rgba(242, 238, 230, 0.04)">
<div style="{LBL}">Where this comes from</div>
<div style="margin-top: 4px; font-size: 13px; line-height: 19px; color: #E4DFD5">{{{{ src }}}}</div>
</div>
</div>
'''
js = f'''var sel = st.sel || 1;
var D = {json.dumps(pins)};
var cur = D.filter(function (o) {{ return o.n === sel; }})[0];
return {{ n: cur.n, sk: cur.sk, en: cur.en, what: cur.what, work: cur.work, who: cur.who, src: cur.src,
pins: D.map(function (o) {{ var on = o.n === sel; return {{ n: o.n, l: o.l, t: o.t, label: o.n + ' ' + o.en, pressed: on ? 'true' : 'false',
border: on ? '2px solid #14110A' : '1px solid #F2EEE6', bg: on ? '#E6BE6A' : 'rgba(11, 13, 16, 0.85)', col: on ? '#14110A' : '#F2EEE6',
pick: function () {{ self.setState({{ sel: o.n }}); }} }}; }}) }};'''
write('CityMap.dc.html', 'City map', body, js)

# ------------------------------------------------------------------ gate (static picture card)
body = f'''<img src="{img('gate')}" alt="3D render: the river gate of Hastinapura, two brick and timber towers with a guard room over the passage and a bridge over the moat" style="position: absolute; left: 0; top: 0; width: 1280px; height: 720px; object-fit: cover">
<div aria-hidden="true" style="position: absolute; left: 0; bottom: 0; width: 1280px; height: 220px; background: linear-gradient(0deg, rgba(11, 13, 16, 0.88), rgba(11, 13, 16, 0))"></div>
<div style="position: absolute; left: 40px; bottom: 34px; width: 760px; {SH}">
<div style="font-size: 12px; font-weight: 600; letter-spacing: 3px; text-transform: uppercase; color: #E6BE6A">Ganga-dvara · the river gate</div>
<h1 style="margin: 6px 0 0; font-family: 'Cinzel', serif; font-weight: 700; font-size: 34px; line-height: 40px; letter-spacing: 4px">GATE, WALL AND MOAT</h1>
<div style="margin-top: 8px; font-size: 15px; line-height: 22px; color: #E4DFD5">Earth bank faced with brick, timber fighting top, towers every fifty metres. Guards close the gates at night. After dark you need a pass word or another way in.</div>
</div>
'''
write('CityGate.dc.html', 'City gate', body, 'return {};')
if os.path.exists(G.PR + 'CityGate.dc.html'): os.remove(G.PR + 'CityGate.dc.html')   # the gate board is not used
_s = open(G.PR + 'CityStreet.dc.html').read().replace('>Astra charge<', '>Astra<'); open(G.PR + 'CityStreet.dc.html', 'w').write(_s)
