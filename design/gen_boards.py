import json
import os
PR = os.environ.get('DESIGN_OUT', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'project')) + '/'
os.makedirs(PR, exist_ok=True)
HEAD = '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>__T__</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
body{margin:0}
button{font-family:inherit;cursor:pointer}
</style>
</helmet>
<div style="width: 1280px; height: 720px; position: relative; overflow: hidden; background: #0B0D10; font-family: 'Inter', system-ui, sans-serif; color: #F2EEE6">
'''
TAIL = '''</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":1280,"height":720}}'>
class Component extends DCLogic {
renderVals() {
var st = this.state || {};
var self = this;
__JS__
}
}
</script>
</body>
</html>
'''
LBL = "font-size: 11px; font-weight: 600; letter-spacing: 2px; text-transform: uppercase; color: #C9C4BA"
def title(h, sub):
    return f'''<div style="position: absolute; left: 32px; top: 22px; display: flex; align-items: baseline; gap: 18px">
<h1 style="margin: 0; font-family: 'Cinzel', serif; font-weight: 700; font-size: 28px; line-height: 36px; letter-spacing: 5px">{h}</h1>
<div style="font-size: 12px; letter-spacing: 3px; text-transform: uppercase; color: #C9C4BA">{sub}</div>
</div>
'''
def field(label, hole, size=15):
    return f'''<div style="border-top: 1px solid rgba(242, 238, 230, 0.25); padding-top: 10px">
<div style="{LBL}">{label}</div>
<div style="margin-top: 4px; font-size: {size}px; line-height: {size + 7}px">{{{{ {hole} }}}}</div>
</div>
'''
def write(name, t, body, js):
    open(PR + name, 'w').write(HEAD.replace('__T__', t) + body + TAIL.replace('__JS__', js)); print(name, len(body) + len(js))
SEL = "border: on ? '2px solid #D8A84A' : '1px solid rgba(242, 238, 230, 0.35)', bg: on ? 'rgba(216, 168, 74, 0.14)' : 'rgba(242, 238, 230, 0.04)', pressed: on ? 'true' : 'false'"

# ------------------------------------------------------------------ organisations
ORG = [
 dict(id='kuru', name='Kuru court', seat='Hastinapura', lead='King Dhritarashtra, Bhishma, Duryodhana', about='The oldest and strongest kingdom of the plain. Historians call the Kuru realm the first state in India.',
      d1='Stand guard at the assembly hall', d2='Carry spoken messages for Vidura, the chamberlain', d3='Ride with the cattle expedition', gain='Army rank, pay in nishka, entry to the palace', rep=3, src='Epic. Historians (Witzel) on the Kuru state.'),
 dict(id='pandava', name='House of Pandu', seat='Indraprastha', lead='Yudhishthira, Bhima, Arjuna, Nakula, Sahadeva', about='Five brothers given the wild half of the kingdom. They build Indraprastha and lose it at dice.',
      d1='Help raise the walls of Indraprastha', d2='March with one brother to the four quarters', d3='Follow them into exile', gain='Dharma standing, bow training', rep=2, src='Epic.'),
 dict(id='panchala', name='Panchala', seat='Kampilya', lead='Drupada, Dhrishtadyumna, Draupadi', about="Old rival of the Kurus, cut in two by Drona's raid. Dhrishtadyumna leads the Pandava army on all eighteen days.",
      d1='Keep order at the svayamvara', d2='Scout the Ganga crossings', d3='Serve in the Panchala line', gain='Chariot access, allies in the war', rep=1, src='Epic.'),
 dict(id='vrishni', name='Vrishni league', seat='Dwaraka', lead='Krishna (chief of the league), Ugrasena (holds the title of king), Balarama, Satyaki', about='A league of Yadava clans ruled by council, not by one king. Krishna drives the chariot of Arjuna unarmed while his own army fights for Duryodhana.',
      d1='Escort envoys to Dwaraka', d2='Guard the sea gate', d3="Carry Krishna's peace message", gain='Safe roads in the west, good counsel', rep=1, src='Epic (Shanti Parva 81). Panini lists the Vrishnis as a league.'),
 dict(id='magadha', name='Magadha', seat='Girivraja', lead='Jarasandha, then his son Sahadeva', about='Strongest kingdom of the east. Jarasandha keeps defeated kings captive in his hill fort until Bhima kills him in a wrestling duel.',
      d1='Enter the wrestling pit', d2='Free the captive kings', d3='Slip a message past the five hills', gain='Wrestling skill, eastern trade', rep=0, src='Epic (Sabha Parva).'),
 dict(id='gandhara', name='Gandhara', seat='Takshashila', lead='Shakuni, Gandhari', about='Hill kingdom of the north-west, known for horses. Shakuni plays the dice for Duryodhana.',
      d1='Bring horses down the north road', d2='Watch the dice hall', d3='Spy on a rival court', gain='The best horses. Dice skill, at a cost in Dharma', rep=1, src='Epic.'),
 dict(id='matsya', name='Matsya', seat='Viratanagara', lead='King Virata, Prince Uttara, the general Kichaka', about='Cattle-rich kingdom where the Pandavas hide for a year as servants.',
      d1='Keep the night watch in the palace', d2='Ride out to recover the raided herds', d3='Train horses in the royal stables', gain='Cattle wealth, a quiet base during the exile', rep=0, src='Epic (Virata Parva).'),
 dict(id='trigarta', name='Trigarta', seat='Prasthala', lead='Susharma', about='Hill raiders and old enemies of Matsya. Their sworn band, the Samshaptakas, vow to kill Arjuna or die.',
      d1='Join a cattle raid', d2='Take the oath of the sworn band', d3='Hold a mountain pass', gain='Fast wealth and fear, at a cost in Dharma', rep=0, src='Epic.'),
 dict(id='forest', name='Forest peoples', seat='The forests', lead='Ekalavya of the Nishadas, Takshaka of the Nagas, Hidimbi and Ghatotkacha', about='Peoples outside the kingdoms. Their homes burn when Khandava forest is cleared. Ghatotkacha later fights for the Pandavas.',
      d1='Hunt with the Nishadas', d2='Warn a Naga village before the fire', d3='Guide travellers through the forest', gain='Tracking, hidden paths, night fighting', rep=1, src='Epic. Reading them as real forest tribes is an interpretation.'),
 dict(id='city', name='School, sutas and crafts', seat='Inside every city', lead='Drona and Kripa (school), Sanjaya and Adhiratha (sutas)', about='The groups inside the walls: the school of arms, the charioteer-bards who drive, sing and carry news, and the craft groups of chariot-makers, smiths, potters and weavers.',
      d1='Set targets at the school', d2='Drive for a suta', d3='Work a forge', gain='Weapon skills, the right to drive, better gear', rep=2, src='Epic and Vedic texts. Organised guilds are firmly attested only from about the 6th century BCE.'),
]
RAT = [('Senani', 'army commander'), ('Purohita', 'royal priest'), ('Suta', 'charioteer-herald'), ('Gramani', 'village headman'), ('Kshattri', 'chamberlain (Vidura)'), ('Samgrahitri', 'treasurer'), ('Bhagadugha', "collector of the king's share"), ('Akshavapa', 'keeper of the dice'), ('Palagala', 'courier')]
body = title('ORGANISATIONS', 'Kingdoms and groups you can serve · click one') + f'''<div style="position: absolute; left: 32px; top: 84px; width: 400px; display: flex; flex-direction: column; gap: 6px">
<sc-for list="{{{{orgs}}}}" as="o" hint-placeholder-count="10">
<button onClick="{{{{ o.pick }}}}" aria-pressed="{{{{ o.pressed }}}}" style="height: 46px; box-sizing: border-box; padding: 0 14px; border-radius: 4px; border: {{{{ o.border }}}}; background: {{{{ o.bg }}}}; color: #F2EEE6; display: flex; align-items: center; justify-content: space-between; gap: 10px; text-align: left">
<span style="font-size: 15px; font-weight: 600">{{{{ o.name }}}}</span>
<span style="font-size: 12px; color: #C9C4BA">{{{{ o.seat }}}}</span>
</button>
</sc-for>
</div>
<div style="position: absolute; left: 468px; top: 84px; width: 780px; display: flex; flex-direction: column; gap: 12px">
<div style="display: flex; justify-content: space-between; align-items: flex-end; gap: 16px">
<div>
<div style="font-size: 12px; font-weight: 600; letter-spacing: 3px; text-transform: uppercase; color: #D8A84A">Seat · {{{{ seat }}}}</div>
<h2 style="margin: 6px 0 0; font-family: 'Cinzel', serif; font-weight: 700; font-size: 34px; line-height: 40px; letter-spacing: 2px">{{{{ name }}}}</h2>
</div>
<div style="text-align: right">
<div style="{LBL}">Your standing</div>
<div style="margin-top: 8px; display: flex; gap: 5px; justify-content: flex-end">
<sc-for list="{{{{pips}}}}" as="p" hint-placeholder-count="5"><span style="width: 30px; height: 8px; background: {{{{ p.c }}}}; border: 1px solid rgba(242, 238, 230, 0.5); box-sizing: border-box"></span></sc-for>
</div>
<div style="margin-top: 6px; font-size: 13px; color: #E4DFD5">{{{{ repText }}}}</div>
</div>
</div>
<p style="margin: 0; font-size: 17px; line-height: 26px; color: #E4DFD5">{{{{ about }}}}</p>
{field('Leaders', 'lead')}
<div style="border-top: 1px solid rgba(242, 238, 230, 0.25); padding-top: 10px">
<div style="{LBL}">Work they give you</div>
<ul style="margin: 6px 0 0; padding-left: 20px; font-size: 15px; line-height: 24px"><li>{{{{ d1 }}}}</li><li>{{{{ d2 }}}}</li><li>{{{{ d3 }}}}</li></ul>
</div>
{field('What you gain', 'gain')}
<div style="font-size: 13px; line-height: 19px; color: #C9C4BA"><span style="font-weight: 600; color: #E6BE6A">Source: </span>{{{{ src }}}}</div>
</div>
<div style="position: absolute; left: 32px; right: 32px; bottom: 18px; border-top: 1px solid rgba(242, 238, 230, 0.25); padding-top: 10px">
<div style="{LBL}">Offices of the court · the king's "jewel-holders" (ratnins), from the Shatapatha Brahmana · each one gives jobs</div>
<div style="margin-top: 8px; display: flex; flex-wrap: wrap; gap: 6px">
''' + ''.join(f'<span style="padding: 5px 9px; border: 1px solid rgba(242, 238, 230, 0.3); border-radius: 4px; font-size: 12px; line-height: 16px"><b style="color: #E6BE6A; font-weight: 600">{a}</b> {b}</span>' for a, b in RAT) + '''
</div>
</div>
'''
js = f'''var sel = st.sel || 'kuru';
var D = {json.dumps(ORG)};
var cur = D.filter(function (o) {{ return o.id === sel; }})[0];
var words = ['Unknown to them', 'Known', 'Trusted', 'Honoured', 'Sworn ally', 'Sworn ally'];
return {{ name: cur.name, seat: cur.seat, lead: cur.lead, about: cur.about, d1: cur.d1, d2: cur.d2, d3: cur.d3, gain: cur.gain, src: cur.src, repText: words[cur.rep],
pips: [0, 1, 2, 3, 4].map(function (i) {{ return {{ c: i < cur.rep ? '#D8A84A' : 'rgba(242, 238, 230, 0.08)' }}; }}),
orgs: D.map(function (o) {{ var on = o.id === sel; return {{ name: o.name, seat: o.seat, {SEL}, pick: function () {{ self.setState({{ sel: o.id }}); }} }}; }}) }};'''
write('Orgs.dc.html', 'Organisations', body, js)

# ------------------------------------------------------------------ work
JOBS = [
 dict(id='palagala', sk='Palagala', en='Courier', where='Palace, every city', pay='2 nishka a run', how='Carry a spoken message between cities. There is no writing, so you must repeat it word for word. Fresh horses wait at each stage.', giver='The chamberlain (kshattri)', opens='Chapter 1', src='Vedic texts list the palagala among the offices of the court. Envoys in the epic speak their messages.'),
 dict(id='gopa', sk='Gopa', en='Cattle guard', where='Cattle pens outside the walls', pay='1 cow for every 10 brought back', how='Guard the herds at pasture. When raiders drive them off, ride out and bring them back.', giver='The cattle overseer', opens='Chapter 1', src='Epic: the two raids on the cattle of Matsya (Virata Parva).'),
 dict(id='suta', sk='Suta', en='Charioteer', where='Royal stables, arena road', pay='3 nishka a race', how='Drive a two-horse chariot. Start with races on the arena road, then drive a warrior in battle.', giver='The master of the sutas', opens='Chapter 2', src='Vedic: the chariot race of the vajapeya rite. Epic: Sanjaya and Adhiratha.'),
 dict(id='aksha', sk='Aksha', en='Dice', where='Dice hall by the palace', pay='The stake you bring', how='Grab a handful from the heap of vibhitaka nuts. The handful is counted off in fours: nothing left over wins (krita), one left over loses (kali).', giver='The keeper of the dice (akshavapa)', opens='Chapter 2', src="Vedic: the gambler's lament, Rigveda 10.34. The exact rules in the epic are uncertain."),
 dict(id='malla', sk='Malla', en='Wrestler', where='Arena', pay='5 nishka a bout', how='Grapple in the sand ring before a crowd. No weapons. Win bouts to face the champion.', giver='The arena master', opens='Chapter 2', src='Epic: Bhima against Jimuta at the festival of Virata, and against Jarasandha.'),
 dict(id='rathakara', sk='Rathakara', en='Chariot-maker', where='Craft quarter', pay='1 nishka a wheel', how='Fit spoked wheels, axles and yoke poles. Better work gives a faster, stronger chariot.', giver='The master wheelwright', opens='Chapter 3', src='Vedic texts name the rathakara among the honoured crafts.'),
 dict(id='karmara', sk='Karmara', en='Smith', where='Craft quarter', pay='1 nishka for 20 arrowheads', how='Forge arrowheads and spear blades. Iron is new and costly. Copper is still common.', giver='The smith', opens='Chapter 3', src='Archaeology: iron arrowheads and spearheads at Atranjikhera, Hastinapura and Jakhera.'),
 dict(id='navika', sk='Navika', en='Ferryman', where='River steps on the Ganga', pay='A measure of grain a crossing', how='Row people, cattle and carts across the river and learn where the fords are.', giver='The head boatman', opens='Chapter 1', src='Epic: Satyavati rows a ferry on the river.'),
 dict(id='mrigaya', sk='Mrigaya', en='Hunter', where='Forests', pay='Paid by the hide', how="Track deer and boar with bow and dogs for a lord's hunting party.", giver='The huntsman', opens='Chapter 1', src='Epic: royal hunts. The hunt in which the dog finds Ekalavya.'),
 dict(id='ashva', sk='Ashvapala', en='Horse-keeper', where='Royal stables', pay='2 nishka a week', how='Break in and tend horses brought from the north-west.', giver='The master of horse', opens='Chapter 3', src="Epic: Nakula serves as Granthika, keeper of Virata's horses."),
 dict(id='bali', sk='Bali', en="King's share escort", where='Villages around the city', pay='3 nishka a trip', how="Ride with the collector who gathers the king's share of the harvest and bring it in safely.", giver="The collector (bhagadugha)", opens='Chapter 4', src='Vedic: bali and bhaga. The one-sixth rule comes from later law books.'),
 dict(id='gudha', sk='Gudhapurusha', en='Secret watcher', where='Any city', pay='6 nishka a report', how='Follow a person in disguise, as a student, a merchant or an ascetic, and report by mouth.', giver='The chamberlain (kshattri)', opens='Chapter 4', src='Later text: the spy types of the Arthashastra. Used here as a game system.'),
]
body = title('WORK', 'Side jobs in and around the city · click a job') + f'''<div style="position: absolute; left: 32px; top: 84px; width: 700px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px">
<sc-for list="{{{{jobs}}}}" as="j" hint-placeholder-count="12">
<button onClick="{{{{ j.pick }}}}" aria-pressed="{{{{ j.pressed }}}}" style="height: 132px; box-sizing: border-box; padding: 12px 14px; border-radius: 4px; border: {{{{ j.border }}}}; background: {{{{ j.bg }}}}; color: #F2EEE6; display: flex; flex-direction: column; gap: 5px; text-align: left">
<span style="font-size: 11px; font-weight: 600; letter-spacing: 2px; text-transform: uppercase; color: #D8A84A">{{{{ j.sk }}}}</span>
<span style="font-size: 17px; font-weight: 600; line-height: 22px">{{{{ j.en }}}}</span>
<span style="font-size: 12px; line-height: 16px; color: #C9C4BA">{{{{ j.where }}}}</span>
<span style="margin-top: auto; font-size: 13px; font-weight: 600; color: #E6BE6A">{{{{ j.pay }}}}</span>
</button>
</sc-for>
</div>
<div style="position: absolute; left: 768px; top: 84px; width: 480px; display: flex; flex-direction: column; gap: 12px">
<div>
<div style="font-size: 12px; font-weight: 600; letter-spacing: 3px; text-transform: uppercase; color: #D8A84A">{{{{ sk }}}}</div>
<h2 style="margin: 6px 0 0; font-family: 'Cinzel', serif; font-weight: 700; font-size: 34px; line-height: 40px; letter-spacing: 2px">{{{{ en }}}}</h2>
</div>
<p style="margin: 0; font-size: 17px; line-height: 26px; color: #E4DFD5">{{{{ how }}}}</p>
{field('Where', 'where')}
{field('Who gives the work', 'giver')}
<div style="border-top: 1px solid rgba(242, 238, 230, 0.25); padding-top: 10px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px">
<div><div style="{LBL}">Pay</div><div style="margin-top: 4px; font-size: 16px; font-weight: 600; color: #E6BE6A">{{{{ pay }}}}</div></div>
<div><div style="{LBL}">Opens in</div><div style="margin-top: 4px; font-size: 16px; font-weight: 600">{{{{ opens }}}}</div></div>
</div>
<div style="border: 1px solid rgba(242, 238, 230, 0.3); border-radius: 4px; padding: 10px 12px; background: rgba(242, 238, 230, 0.04)">
<div style="{LBL}">Where this comes from</div>
<div style="margin-top: 4px; font-size: 13px; line-height: 19px; color: #E4DFD5">{{{{ src }}}}</div>
</div>
<div style="font-size: 12px; line-height: 18px; color: #A9A59C">Pay is in nishka (gold by weight) and cattle. Coins did not exist yet: stamped coins appear in India centuries later.</div>
</div>
'''
js = f'''var sel = st.sel || 'palagala';
var D = {json.dumps(JOBS)};
var cur = D.filter(function (o) {{ return o.id === sel; }})[0];
return {{ sk: cur.sk, en: cur.en, how: cur.how, where: cur.where, giver: cur.giver, pay: cur.pay, opens: cur.opens, src: cur.src,
jobs: D.map(function (o) {{ var on = o.id === sel; return {{ sk: o.sk, en: o.en, where: o.where, pay: o.pay, {SEL}, pick: function () {{ self.setState({{ sel: o.id }}); }} }}; }}) }};'''
write('Work.dc.html', 'Work', body, js)

# ------------------------------------------------------------------ levels
CH = [
 ('The School of Arms', 'Adi Parva', 'Hastinapura', 'Armoury boy and target setter at the school of Drona', 'The Kuru princes train under Drona. Ekalavya, a Nishada prince, gives his thumb as the teacher\'s fee.', 1, 'Bow, the city of Hastinapura'),
 ('The Display of Arms', 'Adi Parva', 'Hastinapura arena', 'Crowd guard at the arena', 'The princes show their skill before the city. Karna challenges Arjuna and Duryodhana makes him king of Anga.', 3, 'Arena jobs, chariot racing'),
 ('The Teacher\'s Fee', 'Adi Parva', 'Kampilya', 'Foot soldier in the levy', 'The pupils of Drona raid Panchala and capture King Drupada. Panchala is cut in two.', 5, 'Panchala on the map'),
 ('The House of Lac', 'Adi Parva', 'Varanavata', 'Escort guard, then tunnel labourer', 'Purochana builds a house of lac for Duryodhana. Vidura sends a miner who digs a tunnel, and the Pandavas escape the fire.', 8, 'Secret work for Vidura'),
 ('The Bride of Panchala', 'Adi Parva', 'Kampilya', 'Retainer of a visiting king', 'Arjuna, dressed as a brahmin, wins Draupadi at the bow contest. The kings brawl.', 10, 'Archery contests'),
 ('Khandavaprastha', 'Adi Parva', 'The Yamuna', 'Settler and wall builder. Picket at the forest fire', 'The kingdom is divided. Indraprastha is built. Khandava forest is burned and the Nagas lose their home.', 12, 'Indraprastha, forest peoples'),
 ('The Hall of Maya', 'Sabha Parva', 'Indraprastha, Girivraja', 'Hauling materials. Guard of the captive kings', 'Maya builds the great hall in fourteen months. Bhima kills Jarasandha of Magadha in a wrestling duel.', 15, 'Magadha, wrestling champion bouts'),
 ('The Four Quarters', 'Sabha Parva', 'The whole map', 'Soldier in a tribute column', 'Arjuna marches north, Bhima east, Sahadeva south, Nakula west, and the kings pay tribute.', 18, 'Choose a road. The world map opens'),
 ('The Rajasuya', 'Sabha Parva', 'Indraprastha', 'Gate steward', 'Kings bring tribute to the royal consecration. Krishna kills Shishupala of Chedi.', 20, 'Court standing'),
 ('The Dice', 'Sabha Parva', 'Hastinapura', 'Doorkeeper of the hall', 'Shakuni plays for Duryodhana. Draupadi is dragged into the hall. The exile is set: twelve forest years and a thirteenth unrecognised.', 22, 'The great Dharma choice'),
 ('The Forest Years', 'Vana Parva', 'Kamyaka and Dvaita', 'Loyal follower, or guard of the Kaurava cattle camp', 'Gandharvas capture Duryodhana on the cattle expedition. Jayadratha abducts Draupadi and is caught.', 25, 'Hunting, forest paths'),
 ('The Hidden Year', 'Virata Parva', 'Viratanagara', 'Palace guard, then herdsman-soldier', 'The Pandavas serve King Virata in disguise. Bhima kills Kichaka. The Trigartas and the Kurus raid the cattle.', 28, 'Matsya, cattle wealth'),
 ('The Embassies', 'Udyoga Parva', 'Upaplavya, Hastinapura, Kurukshetra', 'Escort of the messengers. Digging the camp ditches', 'Sanjaya and Krishna fail to make peace. Seven armies gather against eleven. The rules of fair war are agreed.', 32, 'War camp, your own patti'),
 ('The Ten Days of Bhishma', 'Bhishma Parva', 'Kurukshetra', 'Line infantry and stretcher bearer', 'Days 1 to 10. Bhishma commands the Kauravas and falls to Arjuna on the tenth day.', 36, 'Battle formations'),
 ('The Wheel', 'Drona Parva', 'Kurukshetra', 'Spearman. Torch bearer in the night battle', 'Days 11 to 15. Abhimanyu dies inside the wheel formation on day 13, Jayadratha on day 14, Drona on day 15.', 40, 'Night fighting'),
 ('Karna and Shalya', 'Karna and Shalya Parvas', 'Kurukshetra', 'Arrow carrier. Searcher at the lake', 'Days 16 to 18. Karna falls on day 17. Shalya and Duryodhana fall on day 18.', 44, 'The end of the war'),
 ('The Night Raid', 'Sauptika and Stri Parvas', 'The Pandava camp', 'Sentry who survives', 'Ashvatthama kills the sleeping camp. The women mourn on the field.', 46, 'The last Dharma choice'),
 ('The Horse and the Sea', 'Ashvamedhika and Mausala Parvas', 'The whole map, Dwaraka', 'Escort of the horse. Caravan guard', 'Arjuna follows the sacrificial horse for a year. The Yadavas destroy themselves and the sea takes Dwaraka.', 50, 'Free roam and the ending'),
]
chs = [dict(n=i + 1, t=c[0], parva=c[1], place=c[2], role=c[3], event=c[4], lvl=c[5], gives=c[6]) for i, c in enumerate(CH)]
RK = [('Padati', 'Foot soldier', 'You alone', 1), ('Patti', 'Leader of a patti', '1 chariot, 1 elephant, 3 horse, 5 foot', 8), ('Senamukha', 'Leader of 3 pattis', '3 chariots, 3 elephants, 9 horse, 15 foot', 15), ('Gulma', 'Leader of 9 pattis', '9 chariots, 9 elephants, 27 horse, 45 foot', 22),
      ('Gana', 'Leader of 27 pattis', '27 chariots, 27 elephants, 81 horse, 135 foot', 28), ('Vahini', 'Leader of 81 pattis', '81 chariots, 81 elephants, 243 horse, 405 foot', 34), ('Pritana', 'Leader of 243 pattis', '243 chariots, 243 elephants, 729 horse, 1,215 foot', 40),
      ('Chamu', 'Leader of 729 pattis', '729 chariots, 729 elephants, 2,187 horse, 3,645 foot', 45), ('Anikini', 'Leader of 2,187 pattis', '2,187 chariots, 2,187 elephants, 6,561 horse, 10,935 foot', 50)]
body = title('LEVELS', '18 chapters, like the 18 books of the epic · click a chapter') + f'''<div style="position: absolute; left: 32px; top: 84px; width: 520px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 10px">
<sc-for list="{{{{chs}}}}" as="c" hint-placeholder-count="18">
<button onClick="{{{{ c.pick }}}}" aria-pressed="{{{{ c.pressed }}}}" style="height: 44px; box-sizing: border-box; padding: 0 10px; border-radius: 4px; border: {{{{ c.border }}}}; background: {{{{ c.bg }}}}; color: #F2EEE6; display: flex; align-items: center; gap: 10px; text-align: left">
<span style="flex-shrink: 0; width: 22px; font-size: 13px; font-weight: 600; color: #D8A84A">{{{{ c.n }}}}</span>
<span style="font-size: 14px; font-weight: 600; line-height: 18px">{{{{ c.t }}}}</span>
</button>
</sc-for>
</div>
<div style="position: absolute; left: 32px; top: 546px; width: 520px; border-top: 1px solid rgba(242, 238, 230, 0.25); padding-top: 10px">
<div style="{LBL}">Warrior grade · from the Udyoga Parva</div>
<div style="margin-top: 8px; display: flex; gap: 6px">
<span style="flex: 1 1 0; padding: 7px 8px; border: 1px solid rgba(242, 238, 230, 0.3); border-radius: 4px; font-size: 13px; text-align: center">Ardharathi</span>
<span style="flex: 1 1 0; padding: 7px 8px; border: 1px solid rgba(242, 238, 230, 0.3); border-radius: 4px; font-size: 13px; text-align: center">Rathi</span>
<span style="flex: 1 1 0; padding: 7px 8px; border: 1px solid rgba(242, 238, 230, 0.3); border-radius: 4px; font-size: 13px; text-align: center">Atirathi</span>
<span style="flex: 1 1 0; padding: 7px 8px; border: 1px solid #D8A84A; border-radius: 4px; font-size: 13px; font-weight: 600; text-align: center; color: #E6BE6A">Maharathi</span>
</div>
<div style="margin-top: 8px; font-size: 12px; line-height: 18px; color: #A9A59C">The text gives names for each grade, not numbers, and scholars are unsure which of the top two is higher. The game puts Maharathi on top. Breaking the rules of fair war (striking a man who is fleeing, unarmed, or a driver, drummer or animal) lowers your Dharma.</div>
</div>
<div style="position: absolute; left: 588px; top: 84px; width: 660px; display: flex; flex-direction: column; gap: 12px">
<div style="display: flex; justify-content: space-between; align-items: flex-end; gap: 16px">
<div>
<div style="font-size: 12px; font-weight: 600; letter-spacing: 3px; text-transform: uppercase; color: #D8A84A">Chapter {{{{ n }}}} · {{{{ parva }}}}</div>
<h2 style="margin: 6px 0 0; font-family: 'Cinzel', serif; font-weight: 700; font-size: 32px; line-height: 38px; letter-spacing: 2px">{{{{ t }}}}</h2>
</div>
<div style="flex-shrink: 0; text-align: right"><div style="{LBL}">Level needed</div><div style="font-family: 'Cinzel', serif; font-size: 30px; font-weight: 700; color: #E6BE6A">{{{{ lvl }}}}</div></div>
</div>
{field('What happens in the epic', 'event', 16)}
<div style="border-top: 1px solid rgba(242, 238, 230, 0.25); padding-top: 10px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px">
<div><div style="{LBL}">Place</div><div style="margin-top: 4px; font-size: 15px; line-height: 21px">{{{{ place }}}}</div></div>
<div><div style="{LBL}">This chapter opens</div><div style="margin-top: 4px; font-size: 15px; line-height: 21px">{{{{ gives }}}}</div></div>
</div>
{field('Your part (an ordinary soldier, never one of the heroes)', 'role')}
<div style="border-top: 1px solid rgba(242, 238, 230, 0.25); padding-top: 10px">
<div style="display: flex; justify-content: space-between; align-items: baseline"><div style="{LBL}">Army rank at this level · unit sizes from the Adi Parva</div><div style="font-size: 13px; color: #C9C4BA">9 ranks</div></div>
<div style="margin-top: 8px; display: flex; gap: 4px">
<sc-for list="{{{{ranks}}}}" as="r" hint-placeholder-count="9"><span style="flex: 1 1 0; height: 30px; display: flex; align-items: center; justify-content: center; border: {{{{ r.border }}}}; background: {{{{ r.bg }}}}; border-radius: 3px; font-size: 11px; font-weight: 600; color: {{{{ r.col }}}}">{{{{ r.name }}}}</span></sc-for>
</div>
<div style="margin-top: 8px; font-size: 15px; line-height: 21px"><b style="font-weight: 600; color: #E6BE6A">{{{{ rankName }}}}</b> · {{{{ rankEn }}}} · {{{{ rankUnit }}}}</div>
<div style="margin-top: 4px; font-size: 12px; line-height: 18px; color: #A9A59C">Ten anikinis make one akshauhini: 21,870 chariots, 21,870 elephants, 65,610 horse and 109,350 foot. Only the generals of the story command one.</div>
</div>
</div>
'''
js = f'''var sel = st.sel || 1;
var D = {json.dumps(chs)};
var RK = {json.dumps([dict(name=a, en=b, unit=c, lvl=d) for a, b, c, d in RK])};
var cur = D.filter(function (o) {{ return o.n === sel; }})[0];
var ri = 0; RK.forEach(function (r, i) {{ if (cur.lvl >= r.lvl) ri = i; }});
return {{ n: cur.n, t: cur.t, parva: cur.parva, place: cur.place, role: cur.role, event: cur.event, lvl: cur.lvl, gives: cur.gives, rankName: RK[ri].name, rankEn: RK[ri].en, rankUnit: RK[ri].unit,
ranks: RK.map(function (r, i) {{ return {{ name: r.name, border: i === ri ? '2px solid #D8A84A' : '1px solid rgba(242, 238, 230, 0.3)', bg: i <= ri ? 'rgba(216, 168, 74, 0.16)' : 'transparent', col: i <= ri ? '#F2EEE6' : '#A9A59C' }}; }}),
chs: D.map(function (o) {{ var on = o.n === sel; return {{ n: o.n, t: o.t, {SEL}, pick: function () {{ self.setState({{ sel: o.n }}); }} }}; }}) }};'''
write('Levels.dc.html', 'Levels', body, js)

# ------------------------------------------------------------------ sources (static)
COLS = [
 ('From the epic itself', '#E6BE6A', ['Order of events, people and places: the 18 books (parvas).', 'Indraprastha has a wide moat, white walls, gates, towers and gardens (Adi Parva).', 'Unit ladder from patti to akshauhini, and the numbers (Adi Parva 2).', 'Warrior grades: rathi, atirathi, maharathi (Udyoga Parva).', 'Rules of fair war agreed before the battle (Bhishma Parva 1).', 'Krishna is chief of a league of clans, not a king (Shanti Parva 81).', "The Pandavas' disguises and the cattle raid (Virata Parva)."]),
 ('From archaeology', '#8FB4C8', ['Hastinapura was dug in 1950-52 by B. B. Lal: houses of mud, mud brick and reed-and-clay, Painted Grey Ware pottery, horse bones, glass, a little iron. No stone palaces.', 'A flood layer of the Ganga ends that settlement.', 'Painted Grey Ware culture, about 1200-600 BCE: villages and small towns, iron and copper, rice.', 'Sinauli (dug 2018): wheeled vehicles, coffins and copper swords, about 2000-1800 BCE, a thousand years earlier.', 'Dwaraka: the age of the offshore structures is disputed.']),
 ('From later books (used with care)', '#C9C4BA', ["City plan: Kautilya's Arthashastra (moats, rampart, gates, royal roads, palace north of centre, crafts by quarter).", 'Wooden city wall with towers: Megasthenes on Pataliputra, about 300 BCE.', 'Look of gates, balconies and barrel roofs: stone reliefs at Sanchi and Bharhut, about 100 BCE.', 'Spies and caravan leaders: Arthashastra and Buddhist stories.', 'Guilds are firmly attested only from about the 6th century BCE.']),
 ('What the game invents', '#D99A8A', ['The player: an ordinary soldier who is not in the epic.', 'City size and street layout of the game Hastinapura.', 'Levels, pay rates, standing meters and the Dharma meter.', 'Game roads between cities and all travel times.', 'Which grade ranks highest: the text does not say.', 'No temples, no idols, no coins, no stirrups, no letters: these came later, so the game leaves them out.']),
]
body = title('SOURCES', 'What is from the books, what is from the ground, what we made up') + '<div style="position: absolute; left: 32px; top: 84px; width: 1216px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px">' + ''.join(
 f'''<div style="border: 1px solid rgba(242, 238, 230, 0.25); border-radius: 4px; padding: 14px 16px; box-sizing: border-box; height: 446px">
<div style="font-size: 13px; font-weight: 600; letter-spacing: 2px; text-transform: uppercase; color: {c}">{h}</div>
<ul style="margin: 10px 0 0; padding-left: 18px; font-size: 13px; line-height: 19px; color: #E4DFD5">''' + ''.join(f'<li style="margin-bottom: 7px">{x}</li>' for x in items) + '</ul></div>' for h, c, items in COLS) + f'''</div>
<div style="position: absolute; left: 32px; top: 546px; width: 1216px; border-top: 1px solid rgba(242, 238, 230, 0.25); padding-top: 10px">
<div style="{LBL}">Main works used</div>
<div style="margin-top: 6px; font-size: 13px; line-height: 20px; color: #E4DFD5">The Mahabharata, translation of K. M. Ganguli · Shatapatha Brahmana (Eggeling) · Rigveda 10.34 · Kautilya, Arthashastra, books 1, 2, 10, 11 · Strabo 15.1.36 (Megasthenes) · B. B. Lal, Hastinapura excavation report and writings on Painted Grey Ware · M. Witzel, the Kuru state · Radiocarbon paper on the Sinauli burials · A. S. Gaur on Dwarka · Natural Earth map data.</div>
<div style="margin-top: 8px; font-size: 12px; line-height: 18px; color: #A9A59C">Dates for a real war behind the story are debated: guesses range from about 950 BCE to pure legend, and tradition says 3102 BCE. Some pages could only be checked from search extracts, so a few details still need checking against the full text before the game ships.</div>
</div>
'''
write('Sources.dc.html', 'Sources', body, 'return {};')
