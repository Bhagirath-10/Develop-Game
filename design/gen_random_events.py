"""Writes the seven random events of the Hastinapura streets (doc 02 B4.2) that come up near the player in chapters 1-13:
a wheel in the mud, a lost child at the river steps, a brawl at the sura house, a dice cheat, a loose mare, wood for a
pyre, a stolen water pot.  Each is a short mission in the format of game/schema/mission.schema.json, English and Hindi.
Run by hand (python3 design/gen_random_events.py); the JSON files it writes to game/missions/ are the data the game
reads, and they are kept in git like every other mission file.  Places are existing loc_ ids of game/world/locations.json, plus
the two of the cremation ground that this change adds there."""
import json, os

HERE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'game', 'missions')


def T(key, en, hi):
    return {'key': key, 'en': en, 'hi': hi}


def mission(mid, title, summary, colour, giver, place, radius, chance, hours, chapters, stages, start, dialogue, medals,
            rewards, outcomes, fails, sources, tags, kingdom='kuru'):
    lo, hi = chapters
    req = [{'type': 'chapter_at_least', 'value': lo}]
    if hi < 18: req.append({'type': 'not', 'of': [{'type': 'chapter_at_least', 'value': hi + 1}]})
    return {
        'schema_version': '1.0', 'id': mid, 'kind': 'random_event',
        'title': T(f'm.{mid}.title', *title), 'summary': T(f'm.{mid}.summary', *summary),
        'kingdom': kingdom, 'tags': ['random_event', colour] + tags,
        'giver': {'npc': giver, 'location': place, 'blip': {'icon': 'random', 'color': colour, 'short_range': True}},
        'availability': {'requires': req, 'hours': {'from': hours[0], 'to': hours[1]}, 'repeatable': False, 'max_kings_men': 0},
        'trigger': {'type': 'random_spawn', 'location': place, 'radius_m': radius, 'spawn_chance': chance, 'ask_to_start': False},
        'kings_men': {'allowed': True, 'max_level': 1},
        'retry': {'from': 'start', 'skip_after_fails': 0, 'on_death': 'wake_at_healer'},
        'replay': {'allowed': True},
        'start_stage': start, 'stages': stages, 'global_fail': fails, 'dialogue': dialogue, 'medals': medals,
        'rewards': rewards, 'outcomes': outcomes,
        'cleanup': {'despawn_mission_entities': True, 'keep': []},
        'sources': sources,
    }


def line(mid, conv, n, speaker, mood, en, hi):
    return {'speaker': speaker, 'mood': mood, 'text': T(f'd.{mid}.{conv}.{n}', en, hi)}


def choice(mid, conv, cid, en, hi, effects, then=None, requires=None):
    c = {'id': cid, 'text': T(f'd.{mid}.{conv}.choice.{cid}', en, hi), 'effects': effects}
    if requires: c['requires'] = requires
    if then: c['then'] = then
    return c


def obj(mid, oid, typ, en, hi, **kw):
    o = {'id': oid, 'type': typ, 'hud': T(f'm.{mid}.o.{oid}', en, hi)}
    o.update(kw)
    return o


def fail_hurt(mid, npcs, en, hi):
    return {'id': 'hurt_innocent', 'when': {'type': 'any', 'of': [{'type': 'npc_hurt_by_player', 'npc': n} for n in npcs]},
            'reason': T(f'm.{mid}.f.hurt_innocent', en, hi)}


def medal(mid, mid2, en, hi, check):
    return {'id': mid2, 'text': T(f'm.{mid}.medal.{mid2}', en, hi), 'check': check}


def flag(f, v=True): return {'type': 'flag', 'flag': f, 'equals': v}


def setf(f, v=True): return {'do': 'set_flag', 'flag': f, 'value': v}


DESIGN = lambda note: {'kind': 'design', 'note': note}
out = []

# ---------------------------------------------------------------- 1. a chariot wheel stuck in the mud (blue)
m = 'side_re_stuck_wheel'
out.append(mission(
    m, ('A Wheel in the Mud', 'कीचड़ में पहिया'),
    ('After the rain a young suta has sunk his chariot to the hub at the side of the arena road, and his master is waiting at the arena. Put your shoulder to the wheel.',
     'बारिश के बाद एक युवा सूत का रथ रंगमंच मार्ग के किनारे धुरी तक कीचड़ में धँस गया है, और उसका स्वामी रंगमंच पर राह देख रहा है। पहिये पर कंधा लगाओ।'),
    'blue', 'npc_x_young_suta', 'loc_arena_road_stand', 70, 0.25, (7, 17), (1, 13),
    [
        {'id': 'stuck', 'on_enter': [
            {'do': 'spawn_npc', 'id': 'suta', 'npc': 'npc_x_young_suta', 'model': 'suta_young', 'location': 'loc_arena_road_stand'},
            {'do': 'spawn_prop', 'id': 'chariot', 'model': 'chariot_two_horse_stuck', 'location': 'loc_arena_road_stand'},
            {'do': 'play_dialogue', 'conversation': 'c_call'}],
         'objectives': [obj(m, 'hear_him', 'talk_to', 'Go to the suta by his stuck chariot.', 'धँसे रथ के पास खड़े सूत के पास जाओ।', target='npc_x_young_suta', radius_m=3)],
         'next': 'lift'},
        {'id': 'lift', 'objectives': [obj(m, 'heave', 'minigame', 'Lift the wheel out of the mud when he calls the horses on.', 'जब वह घोड़ों को हाँके, पहिये को कीचड़ से उठाओ।',
                                          target='obj_chariot', minigame='wheel_fitting', params={'variant': 'lift_out', 'difficulty': 1, 'rounds': 1, 'lost_flag': 're.wheel.slipped'})],
         'on_exit': [{'do': 'play_dialogue', 'conversation': 'c_free'}], 'next': 'thanks'},
        {'id': 'thanks', 'objectives': [obj(m, 'answer', 'choose', 'He wants to pay you.', 'वह तुम्हें कुछ देना चाहता है।', params={'conversation': 'c_thanks'})], 'next': 'pass'},
    ], 'stuck',
    [
        {'id': 'c_call', 'kind': 'scripted', 'interrupt': 'drop', 'lines': [
            line(m, 'c_call', 1, 'npc_x_young_suta', 'urgent', 'You there! Put your back to it with me, or my master drives a cart to the arena today and has my hide for a whip.',
                 'अरे, तुम! मेरे साथ ज़ोर लगाओ, नहीं तो आज मेरा स्वामी रंगमंच तक बैलगाड़ी में जाएगा और मेरी खाल का चाबुक बनाएगा।'),
            line(m, 'c_call', 2, 'npc_x_young_suta', 'calm', 'When I call the horses, lift. Not before. The left one bites.',
                 'जब मैं घोड़ों को हाँकूँ, तब उठाना। पहले नहीं। बायाँ वाला काटता है।')]},
        {'id': 'c_free', 'kind': 'scripted', 'interrupt': 'drop', 'lines': [
            line(m, 'c_free', 1, 'npc_x_young_suta', 'amused', 'It moves! It moves! Ha, look at you, mud to the knees. So am I.', 'हिला! हिला! हा, अपने आप को देखो, घुटनों तक कीचड़। मैं भी।')]},
        {'id': 'c_thanks', 'kind': 'choice', 'lines': [
            line(m, 'c_thanks', 1, 'npc_x_young_suta', 'calm', 'I have a few krishnala, and a story about the princes that the bards would pay for. Take one.',
                 'मेरे पास कुछ कृष्णल हैं, और राजकुमारों की एक कहानी जिसके लिए सूत गायक दाम देंगे। एक ले लो।')],
         'choices': [
            choice(m, 'c_thanks', 'coin', 'I will take the krishnala.', 'कृष्णल ले लूँगा।', [{'do': 'add_nishka', 'amount': 0.1}]),
            choice(m, 'c_thanks', 'story', 'Tell me the story.', 'कहानी सुनाओ।', [{'do': 'add_skill_xp', 'skill': 'vak', 'amount': 10}, setf('re.wheel.heard_story')]),
            choice(m, 'c_thanks', 'nothing', 'Keep both. Drive on before he misses you.', 'दोनों रखो। चलो, इससे पहले कि वह तुम्हें ढूँढे।',
                   [{'do': 'add_dharma', 'amount': 1}, setf('re.wheel.no_pay')])]},
    ],
    [medal(m, 'first_heave', 'Lift it out at the first try.', 'पहली बार में ही उठा दो।', {'type': 'not', 'of': [flag('re.wheel.slipped')]}),
     medal(m, 'no_pay', 'Take nothing for it.', 'इसके लिए कुछ मत लो।', flag('re.wheel.no_pay'))],
    {'xp': 30, 'dharma': 2, 'skill_xp': {'bala': 15, 'ratha': 5}, 'standing': {'city': 1}},
    [{'id': 'done', 'rewards': {'flags': {f'{m}.done': True}}}],
    [fail_hurt(m, ['npc_x_young_suta'], 'You struck the man you came to help.', 'तुमने उसी पर हाथ उठाया जिसकी सहायता करने आए थे।')],
    [DESIGN('Random event from doc 02 B4.2 ("A chariot wheel stuck in mud"): blue marker, help raises Dharma (+2, doc 02 B7 "help a random event +1 to +5").'),
     {'kind': 'fact', 'note': 'Sutas are charioteers (doc 02 B4.3); the arena road of the display of arms is the chariot road of chapter 2.'},
     DESIGN('Places: loc_arena_road_stand = the stand by the start line of the arena road.')],
    ['chariot', 'road', 'hastinapura']))

# ---------------------------------------------------------------- 2. a lost child at the river steps (blue)
m = 'side_re_lost_child'
out.append(mission(
    m, ('The Child on the Steps', 'घाट पर बच्चा'),
    ('A small boy is crying on the river steps: he let go of his mother\'s cloth in the crowd of bathers. Find her before he walks into the water.',
     'नदी के घाट पर एक छोटा लड़का रो रहा है: नहाने वालों की भीड़ में उसकी माँ का आँचल छूट गया। उसके पानी में उतरने से पहले उसकी माँ को ढूँढो।'),
    'blue', 'npc_x_lost_boy', 'loc_hastina_steps', 80, 0.25, (6, 18), (1, 13),
    [
        {'id': 'crying', 'on_enter': [
            {'do': 'spawn_npc', 'id': 'boy', 'npc': 'npc_x_lost_boy', 'model': 'boy_small', 'location': 'loc_hastina_steps'},
            {'do': 'spawn_npc', 'id': 'mother', 'npc': 'npc_x_bathing_mother', 'model': 'townswoman', 'location': 'loc_ganga_eastern_steps'},
            {'do': 'play_dialogue', 'conversation': 'c_cry'},
            {'do': 'start_timer', 'timer': 'quick', 'seconds': 90}],
         'objectives': [obj(m, 'kneel', 'talk_to', 'Go to the crying boy on the steps.', 'घाट पर रोते लड़के के पास जाओ।', target='npc_x_lost_boy', radius_m=3),
                        obj(m, 'ask', 'choose', 'Speak to him.', 'उससे बात करो।', params={'conversation': 'c_boy'})],
         'next': 'find'},
        {'id': 'find', 'on_enter': [{'do': 'set_npc_task', 'id': 'boy', 'task': 'follow_player'}],
         'objectives': [obj(m, 'take_him', 'escort', 'Walk him along the steps to look for his mother.', 'उसे घाट के साथ-साथ ले चलो और उसकी माँ को ढूँढो।',
                            target='npc_x_lost_boy', location='loc_ganga_eastern_steps', radius_m=6, params={'walk_pace': True}),
                        obj(m, 'mother', 'talk_to', 'Speak to the woman calling a name.', 'नाम पुकारती स्त्री से बात करो।', target='npc_x_bathing_mother', radius_m=3)],
         'on_exit': [{'do': 'stop_timer', 'timer': 'quick'}], 'next': 'together'},
        {'id': 'together', 'objectives': [obj(m, 'watch', 'watch_cutscene', 'Mother and son.', 'माँ और बेटा।', show_blip=False, params={'conversation': 'c_found'})], 'next': 'pass'},
    ], 'crying',
    [
        {'id': 'c_cry', 'kind': 'scripted', 'interrupt': 'drop', 'lines': [
            line(m, 'c_cry', 1, 'npc_x_lost_boy', 'sad', 'Amma! Amma, where are you?', 'अम्मा! अम्मा, तुम कहाँ हो?')]},
        {'id': 'c_boy', 'kind': 'choice', 'lines': [
            line(m, 'c_boy', 1, 'npc_x_lost_boy', 'afraid', 'She was here. She was holding the pot. Then there were too many legs.', 'वह यहीं थी। घड़ा पकड़े थी। फिर बहुत सारे पैर आ गए।')],
         'choices': [
            choice(m, 'c_boy', 'name', 'What is your name, and hers?', 'तुम्हारा नाम क्या है, और उसका?', [setf('re.child.asked_name')], then='c_name'),
            choice(m, 'c_boy', 'come', 'Take my hand. We will find her.', 'मेरा हाथ पकड़ो। हम उसे ढूँढ लेंगे।', [])]},
        {'id': 'c_name', 'kind': 'scripted', 'interrupt': 'drop', 'lines': [
            line(m, 'c_name', 1, 'npc_x_lost_boy', 'calm', 'I am Somaka. She is Amma. Everybody knows that.', 'मैं सोमक हूँ। वह अम्मा है। यह तो सब जानते हैं।')]},
        {'id': 'c_found', 'kind': 'cutscene', 'lines': [
            line(m, 'c_found', 1, 'npc_x_bathing_mother', 'afraid', 'Somaka! I turned for one breath, one breath, and the steps ate you.', 'सोमक! मैंने एक साँस भर को मुँह फेरा, एक साँस, और घाट तुम्हें निगल गया।'),
            line(m, 'c_found', 2, 'npc_x_bathing_mother', 'calm', 'May the river keep you as you kept him. I have nothing to give but that.', 'जैसे तुमने इसे सँभाला, वैसे ही नदी तुम्हें सँभाले। मेरे पास देने को बस यही है।'),
            line(m, 'c_found', 3, 'npc_x_lost_boy', 'amused', 'He has mud on his feet, Amma.', 'अम्मा, इसके पैरों पर कीचड़ है।')]},
    ],
    [medal(m, 'quick', 'Bring him to his mother within 90 seconds.', '90 सेकंड के भीतर उसे उसकी माँ तक पहुँचाओ।', {'type': 'not', 'of': [{'type': 'timer_expired', 'timer': 'quick'}]}),
     medal(m, 'asked_name', 'Ask him his name.', 'उसका नाम पूछो।', flag('re.child.asked_name'))],
    {'xp': 30, 'dharma': 3, 'skill_xp': {'vak': 10}, 'standing': {'city': 1}},
    [{'id': 'done', 'rewards': {'flags': {f'{m}.done': True}}}],
    [fail_hurt(m, ['npc_x_lost_boy', 'npc_x_bathing_mother'], 'You hurt the people you came to help.', 'तुमने उन्हीं लोगों को चोट पहुँचाई जिनकी सहायता करने आए थे।')],
    [DESIGN('Random event from doc 02 B4.2 ("Lost child at a festival"), here on the bathing steps. The game never lets the player harm a child (doc 02 B7).'),
     {'kind': 'fact', 'note': 'Bathing at the river steps (tirtha) is an everyday act of the epic\'s towns (doc 02 B4.3, pilgrimage).'},
     DESIGN('Places: loc_hastina_steps and loc_ganga_eastern_steps (40 m apart) on the Ganga at Hastinapura.')],
    ['child', 'river', 'hastinapura']))

# ---------------------------------------------------------------- 3. a brawl at the sura house (red)
m = 'side_re_sura_brawl'
out.append(mission(
    m, ('Sura and Fists', 'सुरा और घूँसे'),
    ('Two carters have drunk too much sura over a debt of three krishnala, and the sura house is about to lose its pots. Calm them, or join in.',
     'दो गाड़ीवानों ने तीन कृष्णल के क़र्ज़ पर बहुत सुरा पी ली है, और सुरा-घर के घड़े टूटने वाले हैं। उन्हें शांत करो, या ख़ुद भी कूद पड़ो।'),
    'red', 'npc_x_sura_seller', 'loc_hastinapura_sura_house', 70, 0.25, (16, 24), (1, 13),
    [
        {'id': 'shouting', 'on_enter': [
            {'do': 'spawn_npc', 'id': 'seller', 'npc': 'npc_x_sura_seller', 'model': 'townswoman', 'location': 'loc_hastinapura_sura_house'},
            {'do': 'spawn_npc', 'id': 'brawlers_1', 'npc': 'npc_x_drunk_carter', 'model': 'drunk_carter', 'location': 'loc_hastinapura_sura_house'},
            {'do': 'spawn_npc', 'id': 'brawlers_2', 'npc': 'npc_x_drunk_porter', 'model': 'drunk_carter', 'location': 'loc_hastinapura_sura_house'},
            {'do': 'play_dialogue', 'conversation': 'c_shout'}],
         'objectives': [obj(m, 'reach', 'go_to', 'Go to the sura house.', 'सुरा-घर जाओ।', location='loc_hastinapura_sura_house', radius_m=8),
                        obj(m, 'step_in', 'choose', 'Two drunk carters are about to fight.', 'दो नशे में धुत गाड़ीवान लड़ने ही वाले हैं।', params={'conversation': 'c_brawl'})],
         'next': [{'if': flag('re.brawl.joined'), 'goto': 'fight'}, {'goto': 'settle'}]},
        {'id': 'fight', 'on_enter': [{'do': 'set_npc_task', 'id': 'brawlers_1', 'task': 'fight_player'}, {'do': 'set_npc_task', 'id': 'brawlers_2', 'task': 'fight_player'}],
         'objectives': [obj(m, 'brawl', 'defeat', 'Fists only. Put them both on the floor.', 'केवल घूँसे। दोनों को ज़मीन पर गिराओ।', target='brawlers', count=2, params={'nonlethal': True})],
         'next': 'settle'},
        {'id': 'settle', 'objectives': [obj(m, 'seller', 'talk_to', 'Speak to the sura seller.', 'सुरा बेचने वाली से बात करो।', target='npc_x_sura_seller', radius_m=3)],
         'on_exit': [{'do': 'play_dialogue', 'conversation': 'c_after'}], 'next': 'pass'},
    ], 'shouting',
    [
        {'id': 'c_shout', 'kind': 'scripted', 'interrupt': 'drop', 'lines': [
            line(m, 'c_shout', 1, 'npc_x_drunk_carter', 'angry', 'Three krishnala since the rains! Three! You drink my money in front of my face!', 'बरसात से तीन कृष्णल! तीन! मेरे ही सामने मेरा पैसा पी रहा है!'),
            line(m, 'c_shout', 2, 'npc_x_sura_seller', 'urgent', 'Not inside! Not near the pots! Somebody stop them!', 'अंदर नहीं! घड़ों के पास नहीं! कोई इन्हें रोको!')]},
        {'id': 'c_brawl', 'kind': 'choice', 'lines': [
            line(m, 'c_brawl', 1, 'npc_x_drunk_porter', 'angry', 'Stay out of it, boy, or you get the same.', 'बीच में मत आ, लड़के, नहीं तो तुझे भी यही मिलेगा।')],
         'choices': [
            choice(m, 'c_brawl', 'calm', '(Step between them.) Three krishnala is not worth a split head. Sit down, both of you, and I will hear it.',
                   '(दोनों के बीच खड़े हो जाओ।) तीन कृष्णल के लिए सिर फोड़ना ठीक नहीं। दोनों बैठो, मैं सुनता हूँ।',
                   [{'do': 'add_dharma', 'amount': 3}, {'do': 'add_skill_xp', 'skill': 'vak', 'amount': 15}, setf('re.brawl.calmed')]),
            choice(m, 'c_brawl', 'pay', '(Put three krishnala on the board.) There. The debt is paid. Drink to it and go home.',
                   '(तख़्ते पर तीन कृष्णल रख दो।) लो। क़र्ज़ चुक गया। इसके नाम पर पियो और घर जाओ।',
                   [{'do': 'add_dharma', 'amount': 4}, {'do': 'add_nishka', 'amount': -0.03}, setf('re.brawl.calmed'), setf('re.brawl.paid')],
                   requires={'type': 'dharma_at_least', 'value': 21}),
            choice(m, 'c_brawl', 'join', 'Good. I have wanted a fight all day.', 'अच्छा। मुझे दिन भर से लड़ाई चाहिए थी।',
                   [{'do': 'add_dharma', 'amount': -3}, {'do': 'add_standing', 'org': 'city', 'amount': -1}, setf('re.brawl.joined')])]},
        {'id': 'c_after', 'kind': 'scripted', 'interrupt': 'drop', 'lines': [
            line(m, 'c_after', 1, 'npc_x_sura_seller', 'calm', 'Not one pot broken. Come back when you are thirsty; the first cup is mine.', 'एक भी घड़ा नहीं टूटा। जब प्यास लगे तो लौट आना; पहला प्याला मेरी ओर से।')]},
    ],
    [medal(m, 'no_blow', 'End it without a blow.', 'बिना एक भी घूँसे के इसे ख़त्म करो।', flag('re.brawl.calmed')),
     medal(m, 'paid', 'Pay the debt yourself (Upright or better).', 'क़र्ज़ ख़ुद चुकाओ (सज्जन या उससे ऊपर)।', flag('re.brawl.paid'))],
    {'xp': 35, 'skill_xp': {'malla': 10}},
    [{'id': 'calmed', 'when': flag('re.brawl.calmed'), 'rewards': {'standing': {'city': 1}, 'flags': {f'{m}.done': True}}},
     {'id': 'joined', 'rewards': {'flags': {f'{m}.done': True}}}],
    [fail_hurt(m, ['npc_x_sura_seller'], 'You struck the woman whose house it is.', 'तुमने उसी स्त्री पर हाथ उठाया जिसका यह घर है।')],
    [DESIGN('Random event from doc 02 B4.2 ("Drunken brawl over sura"): red marker; calm it (Defuse, Dharma up) or join it (Dharma down).'),
     {'kind': 'fact', 'note': 'Sura, a grain liquor, and the houses that sell it are known to the epic and the Vedic texts (doc 02 B8 prices a cup at 3 krishnala).'},
     DESIGN('Places: loc_hastinapura_sura_house = the sura house of the market quarter.')],
    ['brawl', 'sura', 'night', 'hastinapura']))

# ---------------------------------------------------------------- 4. a dice cheat (red)
m = 'side_re_dice_cheat'
out.append(mission(
    m, ('The Third Nut', 'तीसरी गुठली'),
    ('In the lane behind the old dice hall a smiling man is winning every throw from a young trader. Watch his hand: there is a nut in it that was not in the heap.',
     'पुरानी द्यूतशाला के पीछे की गली में एक मुस्कुराता आदमी एक युवा व्यापारी से हर दाँव जीत रहा है। उसका हाथ देखो: उसमें एक गुठली है जो ढेर में नहीं थी।'),
    'red', 'npc_x_young_trader', 'loc_dice_hall_lane', 60, 0.3, (15, 23), (2, 9),
    [
        {'id': 'watch', 'on_enter': [
            {'do': 'spawn_npc', 'id': 'trader', 'npc': 'npc_x_young_trader', 'model': 'merchant_young', 'location': 'loc_dice_hall_lane'},
            {'do': 'spawn_npc', 'id': 'cheat', 'npc': 'npc_x_dice_cheat', 'model': 'gambler_smiling', 'location': 'loc_dice_hall_lane'}],
         'objectives': [obj(m, 'look', 'talk_to', 'Stand by the game and watch.', 'खेल के पास खड़े होकर देखो।', target='npc_x_dice_cheat', radius_m=3),
                        obj(m, 'see', 'watch_cutscene', 'Watch his hand.', 'उसका हाथ देखो।', show_blip=False, params={'conversation': 'c_see'})],
         'next': 'decide'},
        {'id': 'decide', 'objectives': [obj(m, 'call', 'choose', 'You saw the third nut.', 'तुमने तीसरी गुठली देख ली।', params={'conversation': 'c_cheat'})],
         'next': [{'if': flag('re.dice.exposed'), 'goto': 'return'}, {'goto': 'pass'}]},
        {'id': 'return', 'objectives': [obj(m, 'trader', 'talk_to', 'Give the trader back his stake.', 'व्यापारी को उसका दाँव लौटाओ।', target='npc_x_young_trader', radius_m=3)],
         'on_exit': [{'do': 'play_dialogue', 'conversation': 'c_thanks'}], 'next': 'pass'},
    ], 'watch',
    [
        {'id': 'c_see', 'kind': 'cutscene', 'lines': [
            line(m, 'c_see', 1, 'narrator', 'calm', 'The trader grabs a handful from the heap of vibhitaka nuts. The smiling man counts them out in fours, and as he counts, his thumb drops one more onto the board.',
                 'व्यापारी बहेड़े की गुठलियों के ढेर से मुट्ठी भरता है। मुस्कुराता आदमी उन्हें चार-चार करके गिनता है, और गिनते-गिनते उसका अँगूठा तख़्ते पर एक और गिरा देता है।'),
            line(m, 'c_see', 2, 'npc_x_dice_cheat', 'amused', 'Kali again! The dice do not love you, friend. One more throw?', 'फिर कलि! पासे तुमसे प्रेम नहीं करते, मित्र। एक दाँव और?')]},
        {'id': 'c_cheat', 'kind': 'choice', 'lines': [
            line(m, 'c_cheat', 1, 'npc_x_dice_cheat', 'calm', '(He sees you watching, and smiles wider. Quietly:) Half of the pot, if your eyes stay tired.',
                 '(वह तुम्हें देखते पाकर और चौड़ा मुस्कुराता है। धीरे से:) आधा दाँव तुम्हारा, अगर तुम्हारी आँखें थकी रहें।')],
         'choices': [
            choice(m, 'c_cheat', 'expose', '(Catch his wrist and open his hand.) Count again. Three nuts were never in the heap.',
                   '(उसकी कलाई पकड़कर मुट्ठी खोलो।) फिर से गिनो। तीसरी गुठली ढेर में कभी थी ही नहीं।',
                   [{'do': 'add_dharma', 'amount': 3}, {'do': 'add_skill_xp', 'skill': 'aksha', 'amount': 15}, setf('re.dice.exposed')]),
            choice(m, 'c_cheat', 'share', '(Say nothing, and hold out your hand.)', '(कुछ मत कहो, और हाथ बढ़ा दो।)',
                   [{'do': 'add_dharma', 'amount': -5}, {'do': 'add_nishka', 'amount': 1}, setf('re.dice.shared')]),
            choice(m, 'c_cheat', 'walk', 'It is not my game. (Walk on.)', 'यह मेरा खेल नहीं। (आगे बढ़ जाओ।)', [setf('re.dice.walked')])]},
        {'id': 'c_thanks', 'kind': 'scripted', 'interrupt': 'drop', 'lines': [
            line(m, 'c_thanks', 1, 'npc_x_young_trader', 'sad', 'That was my father\'s money for two calves. I would have gone home and said the dice took it. I will not play again.',
                 'वह मेरे पिता का दो बछड़ों का पैसा था। मैं घर जाकर कहता कि पासे ले गए। अब मैं फिर नहीं खेलूँगा।')]},
    ],
    [medal(m, 'exposed', 'Expose the cheat.', 'छली को पकड़वाओ।', flag('re.dice.exposed')),
     medal(m, 'kept_hands_clean', 'Take nothing from the pot.', 'दाँव में से कुछ मत लो।', {'type': 'not', 'of': [flag('re.dice.shared')]})],
    {'xp': 35, 'skill_xp': {'aksha': 10}},
    [{'id': 'exposed', 'when': flag('re.dice.exposed'), 'rewards': {'standing': {'city': 1}, 'flags': {f'{m}.done': True}}},
     {'id': 'shared', 'when': flag('re.dice.shared'), 'rewards': {'flags': {f'{m}.done': True}}},
     {'id': 'walked', 'rewards': {'flags': {f'{m}.done': True}}}],
    [fail_hurt(m, ['npc_x_young_trader'], 'You struck the man who was being cheated.', 'तुमने उसी पर हाथ उठाया जिसे ठगा जा रहा था।')],
    [DESIGN('Random event from doc 02 B4.2 ("Dice cheat in the hall"): red marker; expose him (Dharma up) or take a share (Dharma down, doc 02 B7 cheat at dice -10, here only a share: -5).'),
     {'kind': 'fact', 'note': 'Dice of vibhitaka nuts counted in fours, krita and kali (doc 02 B4.3 dice; Rigveda 10.34, the gambler\'s lament).'},
     DESIGN('Places: loc_dice_hall_lane = the lane behind the old dice hall.')],
    ['dice', 'cheat', 'hastinapura']))

# ---------------------------------------------------------------- 5. a mare broke loose (blue)
m = 'side_re_loose_horse'
out.append(mission(
    m, ('The Bay Mare', 'भूरी घोड़ी'),
    ('A bay mare from the north-west has broken loose from the Gandhara stables and is running wild on the royal road. Calm her, then decide whose she is.',
     'उत्तर-पश्चिम की एक भूरी घोड़ी गान्धार अस्तबल से छूटकर राजमार्ग पर बेकाबू दौड़ रही है। उसे शांत करो, फिर तय करो कि वह किसकी है।'),
    'blue', 'npc_x_stable_boy', 'loc_hastina_royal_road', 80, 0.25, (6, 18), (1, 13),
    [
        {'id': 'loose', 'on_enter': [
            {'do': 'spawn_npc', 'id': 'mare', 'npc': 'npc_x_bay_mare', 'model': 'horse_bay', 'location': 'loc_hastina_royal_road'},
            {'do': 'spawn_npc', 'id': 'boy', 'npc': 'npc_x_stable_boy', 'model': 'stable_boy', 'location': 'loc_hastina_royal_road'},
            {'do': 'play_dialogue', 'conversation': 'c_shout'}],
         'objectives': [obj(m, 'calm', 'minigame', 'Get hold of her halter and calm her.', 'उसकी लगाम पकड़कर उसे शांत करो।', target='npc_x_bay_mare', minigame='wrestling',
                            params={'variant': 'halter', 'difficulty': 1, 'rounds': 1, 'nonlethal': True, 'lost_flag': 're.mare.kicked'})],
         'next': 'decide'},
        {'id': 'decide', 'objectives': [obj(m, 'whose', 'choose', 'The mare stands quiet in your hand.', 'घोड़ी तुम्हारे हाथ में शांत खड़ी है।', params={'conversation': 'c_mare'})],
         'next': [{'if': flag('re.mare.kept'), 'goto': 'pass'}, {'goto': 'lead'}]},
        {'id': 'lead', 'on_enter': [{'do': 'set_npc_task', 'id': 'boy', 'task': 'follow_player'}],
         'objectives': [obj(m, 'stable', 'escort', 'Lead her back to the Gandhara stables.', 'उसे गान्धार अस्तबल तक वापस ले चलो।', target='npc_x_bay_mare',
                            location='loc_gandhara_stable', radius_m=8, params={'leading_rope': True})],
         'on_exit': [{'do': 'play_dialogue', 'conversation': 'c_home'}], 'next': 'pass'},
    ], 'loose',
    [
        {'id': 'c_shout', 'kind': 'scripted', 'interrupt': 'drop', 'lines': [
            line(m, 'c_shout', 1, 'npc_x_stable_boy', 'afraid', 'She jumped the rail! If she breaks a leg on the road the trader will sell me to pay for her!',
                 'वह बाड़ फाँद गई! अगर सड़क पर उसकी टाँग टूटी तो व्यापारी उसके दाम के लिए मुझे बेच देगा!')]},
        {'id': 'c_mare', 'kind': 'choice', 'lines': [
            line(m, 'c_mare', 1, 'narrator', 'calm', 'She is worth more than a year of your pay. The boy is still far down the road, and a man by the gate is already asking what you want for her.',
                 'उसका दाम तुम्हारी साल भर की कमाई से अधिक है। लड़का अभी सड़क पर बहुत पीछे है, और फाटक के पास एक आदमी पहले ही पूछ रहा है कि तुम उसके क्या लोगे।')],
         'choices': [
            choice(m, 'c_mare', 'return', 'Wait for the boy, and walk her home with him.', 'लड़के की प्रतीक्षा करो, और उसके साथ उसे घर ले चलो।',
                   [{'do': 'add_dharma', 'amount': 2}, setf('re.mare.returned')]),
            choice(m, 'c_mare', 'sell', 'Sell her to the man at the gate. Who will know?', 'फाटक वाले आदमी को बेच दो। किसे पता चलेगा?',
                   [{'do': 'add_dharma', 'amount': -7}, {'do': 'add_nishka', 'amount': 3}, {'do': 'add_standing', 'org': 'gandhara', 'amount': -1}, setf('re.mare.kept')])]},
        {'id': 'c_home', 'kind': 'scripted', 'interrupt': 'drop', 'lines': [
            line(m, 'c_home', 1, 'npc_x_stable_boy', 'calm', 'Not a scratch on her. I will say a soldier caught her, and the trader will not believe me, and I will not care.',
                 'उसे एक खरोंच तक नहीं। मैं कहूँगा कि एक सैनिक ने उसे पकड़ा, व्यापारी मेरी बात नहीं मानेगा, और मुझे परवाह नहीं।')]},
    ],
    [medal(m, 'no_kick', 'Calm her without being kicked.', 'बिना लात खाए उसे शांत करो।', {'type': 'not', 'of': [flag('re.mare.kicked')]}),
     medal(m, 'returned', 'Bring her home.', 'उसे घर पहुँचाओ।', flag('re.mare.returned'))],
    {'xp': 40, 'skill_xp': {'ashva': 15}},
    [{'id': 'returned', 'when': flag('re.mare.returned'), 'rewards': {'standing': {'gandhara': 1}, 'flags': {f'{m}.done': True}}},
     {'id': 'sold', 'rewards': {'flags': {f'{m}.done': True}}}],
    [fail_hurt(m, ['npc_x_stable_boy'], 'You struck the stable boy.', 'तुमने अस्तबल के लड़के पर हाथ उठाया।'),
     {'id': 'mare_hurt', 'when': {'type': 'npc_hurt_by_player', 'npc': 'npc_x_bay_mare'},
      'reason': T(f'm.{m}.f.mare_hurt', 'You struck the frightened mare and she bolted into the town.', 'तुमने डरी हुई घोड़ी पर वार किया और वह नगर में भाग गई।')}],
    [DESIGN('Random event from doc 02 B4.2 ("A horse broke loose"): blue marker; catch and return it (Dharma up) or keep it (horse thief, Dharma down).'),
     {'kind': 'fact', 'note': 'Horses came from the north-west (doc 02 B4.1, the horse trader from Gandhara).'},
     DESIGN('Places: loc_hastina_royal_road and loc_gandhara_stable (the Gandhara stables) in Hastinapura.')],
    ['horse', 'road', 'hastinapura'], kingdom='kuru'))

# ---------------------------------------------------------------- 6. wood for a pyre (blue)
m = 'side_re_funeral_wood'
out.append(mission(
    m, ('Wood for the Pyre', 'चिता के लिए लकड़ी'),
    ('A potter\'s son stands at the cremation ground with his father\'s body and half a pyre. The woodseller cheated him. Carry wood from the stack by the road.',
     'एक कुम्हार का बेटा श्मशान में अपने पिता के शव और आधी चिता के साथ खड़ा है। लकड़ी वाले ने उसे ठग लिया। सड़क के पास के ढेर से लकड़ी ढोकर लाओ।'),
    'blue', 'npc_x_mourning_son', 'loc_hastina_shmashana', 90, 0.2, (6, 17), (1, 13),
    [
        {'id': 'ask', 'on_enter': [
            {'do': 'spawn_npc', 'id': 'son', 'npc': 'npc_x_mourning_son', 'model': 'potter_young', 'location': 'loc_hastina_shmashana'},
            {'do': 'spawn_prop', 'id': 'obj_pyre_wood', 'model': 'firewood_bundle', 'location': 'loc_shmashana_woodpile'}],
         'objectives': [obj(m, 'son', 'talk_to', 'Go to the young man by the half-built pyre.', 'आधी बनी चिता के पास खड़े युवक के पास जाओ।', target='npc_x_mourning_son', radius_m=3)],
         'on_exit': [{'do': 'play_dialogue', 'conversation': 'c_son'}], 'next': 'wood'},
        {'id': 'wood', 'on_enter': [{'do': 'start_timer', 'timer': 'sunset', 'seconds': 180}], 'on_exit': [{'do': 'stop_timer', 'timer': 'sunset'}], 'objectives': [
            obj(m, 'take', 'collect', 'Take three bundles of wood from the stack by the road.', 'सड़क के पास के ढेर से लकड़ी के तीन गट्ठर लो।', target='obj_pyre_wood', count=3, location='loc_shmashana_woodpile', radius_m=8),
            obj(m, 'bring', 'deliver', 'Bring them to the pyre.', 'उन्हें चिता तक लाओ।', target='obj_pyre_wood', location='loc_hastina_shmashana', radius_m=5)],
         'next': 'rites'},
        {'id': 'rites', 'objectives': [obj(m, 'fire', 'watch_cutscene', 'The son lights the pyre.', 'बेटा चिता को अग्नि देता है।', show_blip=False, params={'conversation': 'c_rites'})], 'next': 'pass'},
    ], 'ask',
    [
        {'id': 'c_son', 'kind': 'scripted', 'interrupt': 'drop', 'lines': [
            line(m, 'c_son', 1, 'npc_x_mourning_son', 'sad', 'He sold me wet wood and half of what I paid for. It will not burn, and the sun is going.', 'उसने मुझे गीली लकड़ी बेची और जितने का दाम लिया उसकी आधी। यह जलेगी नहीं, और सूरज ढल रहा है।'),
            line(m, 'c_son', 2, 'npc_x_mourning_son', 'sad', 'There is dry wood in the stack by the road. I cannot leave him alone to carry it.', 'सड़क के पास के ढेर में सूखी लकड़ी है। मैं उसे अकेला छोड़कर ढो नहीं सकता।')]},
        {'id': 'c_rites', 'kind': 'cutscene', 'lines': [
            line(m, 'c_rites', 1, 'narrator', 'calm', 'The son walks round the pyre with the fire, as a son must, and the dry wood takes it at once.', 'बेटा अग्नि लेकर चिता की परिक्रमा करता है, जैसा पुत्र को करना होता है, और सूखी लकड़ी तुरंत आग पकड़ लेती है।'),
            line(m, 'c_rites', 2, 'npc_x_mourning_son', 'sad', 'He made pots for forty years. Every house in our lane drinks from his hands. Thank you for carrying him the last of it.',
                 'उन्होंने चालीस वर्ष घड़े बनाए। हमारी गली का हर घर उनके हाथों का पानी पीता है। धन्यवाद कि तुमने उनके लिए यह अंतिम बोझ उठाया।')]},
    ],
    [medal(m, 'before_sunset', 'Bring the wood before the sun goes (within 3 minutes).', 'सूरज ढलने से पहले लकड़ी लाओ (3 मिनट के भीतर)।', {'type': 'not', 'of': [{'type': 'timer_expired', 'timer': 'sunset'}]}),
     medal(m, 'all_three', 'Carry all three bundles.', 'तीनों गट्ठर ढोओ।', {'type': 'objective_done', 'objective': 'bring'})],
    {'xp': 30, 'dharma': 3, 'skill_xp': {'bala': 15}, 'standing': {'city': 1}},
    [{'id': 'done', 'rewards': {'flags': {f'{m}.done': True}}}],
    [fail_hurt(m, ['npc_x_mourning_son'], 'You struck a man at his father\'s pyre.', 'तुमने एक आदमी पर उसके पिता की चिता के पास हाथ उठाया।')],
    [DESIGN('Random event from doc 02 B4.2 ("Funeral party needs wood"): blue marker, help raises Dharma.'),
     {'kind': 'fact', 'note': 'Cremation on a wood pyre, lit by the son, and the cremation ground outside the town (the epic\'s funerals, Stri Parva).'},
     DESIGN('Places: new loc_hastina_shmashana = the cremation ground of Hastinapura (poi hastina_shmashana); new loc_shmashana_woodpile = a woodpile 60 m from it by the road.')],
    ['funeral', 'carry', 'hastinapura']))

# ---------------------------------------------------------------- 7. a stolen water pot (red)
m = 'side_re_pot_thief'
out.append(mission(
    m, ('The Copper Pot', 'ताँबे का घड़ा'),
    ('At the lane well a thin man snatches a woman\'s copper water pot and runs. Run him down. What you do with him then is up to you.',
     'गली के कुएँ पर एक दुबला आदमी एक स्त्री का ताँबे का घड़ा छीनकर भागता है। उसे पकड़ो। फिर उसके साथ क्या करना है, यह तुम पर है।'),
    'red', 'npc_x_well_woman', 'loc_lodging_lane_well', 70, 0.25, (6, 12), (1, 13),
    [
        {'id': 'snatch', 'checkpoint': True, 'on_enter': [
            {'do': 'spawn_npc', 'id': 'woman', 'npc': 'npc_x_well_woman', 'model': 'townswoman', 'location': 'loc_lodging_lane_well'},
            {'do': 'spawn_npc', 'id': 'thief', 'npc': 'npc_x_pot_thief', 'model': 'beggar_thin', 'location': 'loc_lodging_lane_well'},
            {'do': 'set_npc_task', 'id': 'thief', 'task': 'flee'},
            {'do': 'play_dialogue', 'conversation': 'c_cry'},
            {'do': 'start_timer', 'timer': 'catch', 'seconds': 45}],
         'objectives': [obj(m, 'run_down', 'follow', 'Run the thief down before he loses you in the lanes.', 'चोर के गलियों में खो जाने से पहले उसे पकड़ो।',
                            target='npc_x_pot_thief', location='loc_milk_sellers_yard', radius_m=4, params={'catch': True, 'lose_distance_m': 150, 'lost_flag': 're.pot.escaped'})],
         'fail': [{'id': 'escaped', 'when': flag('re.pot.escaped'),
                   'reason': T(f'm.{m}.f.escaped', 'He slipped into the lanes, and the pot with him.', 'वह गलियों में खिसक गया, और घड़ा भी उसके साथ।')}],
         'on_exit': [{'do': 'stop_timer', 'timer': 'catch'}], 'next': 'judge'},
        {'id': 'judge', 'objectives': [obj(m, 'decide', 'choose', 'He is on his knees, the pot in his arms.', 'वह घुटनों पर है, घड़ा उसकी बाँहों में।', params={'conversation': 'c_thief'})],
         'next': 'pot_back'},
        {'id': 'pot_back', 'objectives': [obj(m, 'return_pot', 'talk_to', 'Take the pot back to the woman at the well.', 'घड़ा कुएँ पर उस स्त्री को लौटाओ।', target='npc_x_well_woman', radius_m=3)],
         'on_exit': [{'do': 'play_dialogue', 'conversation': 'c_woman'}], 'next': 'pass'},
    ], 'snatch',
    [
        {'id': 'c_cry', 'kind': 'scripted', 'interrupt': 'drop', 'lines': [
            line(m, 'c_cry', 1, 'npc_x_well_woman', 'angry', 'My pot! Stop him! It was my mother\'s!', 'मेरा घड़ा! पकड़ो उसे! वह मेरी माँ का था!')]},
        {'id': 'c_thief', 'kind': 'choice', 'lines': [
            line(m, 'c_thief', 1, 'npc_x_pot_thief', 'afraid', 'Copper buys rice for four days. I have two children and no work since the floods. Do what you like.',
                 'ताँबे से चार दिन का चावल आता है। मेरे दो बच्चे हैं और बाढ़ के बाद से कोई काम नहीं। जो चाहो करो।')],
         'choices': [
            choice(m, 'c_thief', 'watch', 'Get up. The gate watchman will hear this, not me.', 'उठो। यह पहरेदार सुनेगा, मैं नहीं।',
                   [{'do': 'add_standing', 'org': 'city', 'amount': 1}, setf('re.pot.to_watch')]),
            choice(m, 'c_thief', 'let_go', '(Take the pot, and put a handful of grain-money in his hand.) Buy the rice. Do not come back to this well.',
                   '(घड़ा ले लो, और उसके हाथ में अनाज भर का पैसा रख दो।) चावल ले लो। इस कुएँ पर फिर मत आना।',
                   [{'do': 'add_dharma', 'amount': 3}, {'do': 'add_nishka', 'amount': -0.1}, setf('re.pot.mercy')]),
            choice(m, 'c_thief', 'beat', '(Take the pot, and teach him with your fists.)', '(घड़ा ले लो, और घूँसों से उसे सबक सिखाओ।)',
                   [{'do': 'add_dharma', 'amount': -5}, setf('re.pot.beaten')])]},
        {'id': 'c_woman', 'kind': 'scripted', 'interrupt': 'drop', 'lines': [
            line(m, 'c_woman', 1, 'npc_x_well_woman', 'calm', 'Not a dent in it. My mother carried water in this to the old king\'s kitchens. You are Gauri\'s boy, are you not?',
                 'इसमें एक गड्ढा तक नहीं। मेरी माँ इसमें पुराने राजा की रसोई तक पानी ले जाती थी। तुम गौरी के बेटे हो न?')]},
    ],
    [medal(m, 'fast_catch', 'Run him down within 30 seconds.', '30 सेकंड के भीतर उसे पकड़ो।', {'type': 'not', 'of': [{'type': 'timer_expired', 'timer': 'catch'}]}),
     medal(m, 'mercy', 'Feed him instead of beating him.', 'उसे पीटने के बजाय उसका पेट भरो।', flag('re.pot.mercy'))],
    {'xp': 35, 'skill_xp': {'bala': 15}},
    [{'id': 'mercy', 'when': flag('re.pot.mercy'), 'rewards': {'flags': {f'{m}.done': True}}},
     {'id': 'to_watch', 'when': flag('re.pot.to_watch'), 'rewards': {'flags': {f'{m}.done': True}}},
     {'id': 'beaten', 'rewards': {'flags': {f'{m}.done': True}}}],
    [fail_hurt(m, ['npc_x_well_woman'], 'You struck the woman you were helping.', 'तुमने उसी स्त्री पर हाथ उठाया जिसकी सहायता कर रहे थे।')],
    [DESIGN('Random event from doc 02 B4.2 (a thief: catch him and judge him; theft from a stall is level 1 of the king\'s men, doc 02 B6): red marker; feed him (Dharma up), give him to the watch (standing), beat him (Dharma down).'),
     {'kind': 'fact', 'note': 'Copper vessels and the lane well of a town; Gauri is the Sainik\'s mother (game/characters/roster.json o_gauri).'},
     DESIGN('Places: loc_lodging_lane_well (the lane well by the Sainik\'s lodging) and loc_milk_sellers_yard.')],
    ['thief', 'chase', 'choice', 'hastinapura']))

for mm in out:
    with open(os.path.join(HERE, mm['id'] + '.json'), 'w', encoding='utf-8') as f:
        json.dump(mm, f, ensure_ascii=False, indent=2); f.write('\n')
print('wrote', len(out), 'random events:', ', '.join(m['id'] for m in out))
