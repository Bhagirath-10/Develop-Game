// What the small games say (index.js): the help line of each, the word on its button, and why a round was won or lost.
// English and Hindi, a few words each: they are read while the hands are busy.
const W = {
  begin: ['Begin', 'शुरू करें'], hold: ['Hold', 'दबाए रखें'], hit: ['Strike', 'मारें'], cheat: ['He cheats!', 'यह छल है!'],
  win_n: ['Win {n}', '{n} जीतें'], stay_n: ['{n} falls', '{n} दाँव'], leave: ['Not now', 'अभी नहीं'], next: ['Tap to go on', 'आगे बढ़ने को छुएँ'],
  // heave: hold, let go at the right strain
  h_heave_fit: ['Hold to lift. Let go when the hub meets the axle.', 'उठाने को दबाए रखें। नाभि धुरी से मिले तो छोड़ें।'],
  h_heave_mud: ['Hold to push. Let go in the gold.', 'ज़ोर लगाने को दबाए रखें। सुनहरे निशान में छोड़ें।'],
  h_heave_call: ['Wait for his call. Then hold. Let go in the gold.', 'पुकार की राह देखें। फिर दबाएँ, सुनहरे में छोड़ें।'],
  h_heave_leg: ['Hold to lift. Let go in the gold: he pulls free.', 'उठाने को दबाए रखें। सुनहरे में छोड़ें।'],
  h_heave_iron: ['Hold the bellows. Let go when the iron is orange.', 'धौंकनी दबाए रखें। लोहा नारंगी हो तो छोड़ें।'],
  heave_ok: ['Well lifted.', 'ठीक उठाया।'], heave_soft: ['Too soon. It sank back.', 'जल्दी छोड़ा। वह फिर धँस गया।'], heave_hard: ['Too long. Your grip slipped.', 'बहुत देर। पकड़ छूट गई।'],
  heave_early: ['He had not called yet.', 'उसने अभी पुकारा नहीं था।'], call: ['Now!', 'अब!'],
  iron_ok: ['Good heat. Now strike.', 'आँच ठीक। अब मारो।'], iron_soft: ['Too cold. It will crack.', 'ठंडा रहा। चटक जाएगा।'], iron_hard: ['Burnt. Let go sooner.', 'जल गया। पहले छोड़ो।'],
  fit_ok: ['The wheel is on.', 'पहिया चढ़ गया।'], fit_soft: ['Too low. The hub missed.', 'नीचे रहा। नाभि चूकी।'], fit_hard: ['Too high. The hub missed.', 'ऊपर गया। नाभि चूकी।'],
  // beat: blows in time
  h_beat: ['Strike when the ring closes on the pin.', 'घेरा कील पर सिमटे, तब मारें।'], h_beat_iron: ['Strike when the ring closes on the iron.', 'घेरा लोहे पर सिमटे, तब मारें।'],
  beat_ok: ['The pin is home.', 'कील बैठ गई।'], beat_iron_ok: ['A good head.', 'अच्छी नोक।'], beat_bad: ['Out of time. Strike as it closes.', 'ताल चूकी। घेरा सिमटे तब मारें।'], beat_iron_bad: ['Spoiled. Strike as it closes.', 'बिगड़ गई। घेरा सिमटे तब मारें।'],
  // steady: keep it in the band
  h_steady: ['Hold and let go. Keep it in the gold.', 'दबाएँ और छोड़ें। सुनहरे में रखें।'],
  h_steady_embers: ['Hold to blow. Keep the glow in the gold.', 'फूँकने को दबाएँ। चमक सुनहरे में रखें।'], h_steady_conch: ['Hold to blow. Keep your breath in the gold.', 'फूँकने को दबाएँ। साँस सुनहरे में रखें।'],
  h_steady_leg: ['Hold to press. Keep his leg in the gold.', 'थामने को दबाएँ। टाँग सुनहरे में रखें।'], h_steady_mare: ['Hold to draw her in. Let go to give.', 'खींचने को दबाएँ। ढील देने को छोड़ें।'],
  h_steady_team: ['Hold to draw the reins. Let go to give.', 'रास खींचने को दबाएँ। ढील को छोड़ें।'], h_steady_oil: ['Hold to pour. Keep the oil in the gold.', 'डालने को दबाएँ। तेल सुनहरे में रखें।'],
  h_steady_cloth: ['Hold to pull. Keep the cloth in the gold.', 'खींचने को दबाएँ। कपड़ा सुनहरे में रखें।'],
  embers_ok: ['It catches.', 'आग जगी।'], embers_low: ['Too soft. It went grey.', 'धीमी फूँक। राख हो गया।'], embers_high: ['Too hard. Only smoke.', 'बहुत ज़ोर से। बस धुआँ।'],
  conch_ok: ['It rings over the camp.', 'शिविर में गूँज उठी।'], conch_low: ['Too soft. Only air.', 'धीमी फूँक। बस हवा।'], conch_high: ['Too hard. It cracked.', 'बहुत ज़ोर से। स्वर फटा।'],
  leg_ok: ['He breathes. It is set.', 'उसने साँस ली। हड्डी बैठी।'], leg_low: ['Too loose. The leg slipped.', 'ढीला पकड़ा। टाँग खिसकी।'], leg_high: ['Too tight. He cried out.', 'बहुत कसा। वह चीखा।'],
  mare_ok: ['She lowers her head.', 'उसने सिर झुका लिया।'], mare_low: ['Too loose. She pulled away.', 'ढील अधिक। वह छूट गई।'], mare_high: ['Too hard. She reared.', 'बहुत खींचा। वह बिदकी।'],
  team_ok: ['They stand.', 'वे थम गए।'], team_low: ['Too loose. They started.', 'ढील अधिक। वे चल पड़े।'], team_high: ['Too hard. They reared.', 'बहुत खींचा। वे बिदके।'],
  oil_ok: ['It turns without a sound.', 'बिना आवाज़ घूमती है।'], oil_low: ['Too little. It squeals.', 'तेल कम। चरमराती है।'], oil_high: ['Too much. It ran off.', 'तेल अधिक। बह गया।'],
  cloth_ok: ['Tight and quiet.', 'कसा हुआ, चुप।'], cloth_low: ['Too loose. It fell off.', 'ढीला रहा। उतर गया।'], cloth_high: ['Too tight. It tore.', 'बहुत कसा। फट गया।'],
  // hush: work while nobody looks
  h_hush_deer: ['Hold to loosen. Stop when her ears go up.', 'खोलने को दबाएँ। कान खड़े हों तो रुकें।'], h_hush_horse: ['Hold to cut. Stop when he lifts his head.', 'काटने को दबाएँ। वह सिर उठाए तो रुकें।'],
  h_hush_rope: ['Hold to work the rope. Stop when he turns.', 'रस्सी खोलने को दबाएँ। वह मुड़े तो रुकें।'],
  hush_deer_ok: ['The strap is loose.', 'पट्टा खुल गया।'], hush_deer_bad: ['She kicked. Stop when her ears go up.', 'वह बिदकी। कान खड़े हों तो रुकें।'],
  hush_horse_ok: ['The strap is cut.', 'पट्टा कट गया।'], hush_horse_bad: ['He shied. Stop when he lifts his head.', 'वह बिदका। सिर उठाए तो रुकें।'],
  hush_rope_ok: ['The rope gives.', 'रस्सी ढीली हुई।'], hush_rope_bad: ['He saw you. Stop when he turns.', 'उसने देख लिया। वह मुड़े तो रुकें।'],
  // pick: what is asked, what it was
  q_deer: ['Which is the deer?', 'हिरन कौन-सा है?'], q_dog: ['Which is the dog? Its claws show.', 'कुत्ता कौन-सा है? उसके नाख़ून दिखते हैं।'], q_cow: ['Which are the cattle?', 'गाय-बैल कौन-से हैं?'], q_child: ['Which is the child?', 'बच्चा कौन-सा है?'], q_man: ['Which is the barefoot man?', 'नंगे पैर कौन चला?'],
  q_oxcart: ['Which is the ox cart?', 'बैलगाड़ी कौन-सी है?'], q_chariot: ['Which is the chariot?', 'रथ कौन-सा है?'], q_mace: ['Who dragged a mace?', 'गदा कौन घसीट रहा था?'],
  k_deer: ['A deer: small, split, pointed.', 'हिरन: छोटा, फटा, नुकीला खुर।'], k_cow: ['Cattle: big, split, round.', 'गाय-बैल: बड़ा, फटा, गोल खुर।'], k_horse: ['A horse: one round hoof.', 'घोड़ा: एक गोल खुर।'], k_dog: ['A dog: four toes and claws.', 'कुत्ता: चार उँगलियाँ और नाखून।'], k_cat: ['A leopard: toes, but no claws.', 'तेंदुआ: उँगलियाँ हैं, नाखून नहीं।'],
  k_man: ['A grown man: bare foot, five toes.', 'बड़ा आदमी: नंगा पैर, पाँच उँगलियाँ।'], k_child: ['A child: the same foot, but small.', 'बच्चा: वही पैर, पर छोटा।'], k_shod: ['Sandals: no toes to see.', 'चप्पल: उँगलियाँ नहीं दिखतीं।'], k_oxcart: ['An ox cart: broad ruts, split hooves.', 'बैलगाड़ी: चौड़ी लीक, फटे खुर।'], k_chariot: ['A chariot: thin ruts, round hooves.', 'रथ: पतली लीक, गोल खुर।'],
  k_mace: ['One straight, heavy furrow.', 'एक सीधी, गहरी लकीर।'], k_snake: ['It winds: only a snake.', 'लहराती है: बस साँप।'], k_stick: ['Round holes: a walking stick.', 'गोल छेद: चलने की लाठी।'],
  q_fresh: ['Which is the freshest?', 'सबसे ताज़ा कौन-सा है?'], y_fresh: ['Sharp edges: fresh.', 'साफ़ किनारे: ताज़ा।'], n_fresh: ['Old: crumbled, leaves on it.', 'पुराना: किनारे झड़े, ऊपर पत्ते।'],
  q_away: ['Which goes away from you?', 'तुमसे दूर कौन जा रहा है?'], y_away: ['The toes show the way.', 'आगे का सिरा राह दिखाता है।'], n_away: ['No. That one comes toward you.', 'नहीं। वह तुम्हारी ओर आता है।'],
  q_heavy: ['Which cart is loaded?', 'लदी हुई गाड़ी कौन-सी है?'], y_heavy: ['Deep ruts: a heavy load.', 'गहरी लीक: भारी बोझ।'], n_heavy: ['Shallow: that cart is empty.', 'हल्की लीक: वह गाड़ी ख़ाली है।'],
  q_run: ['Which one ran?', 'कौन दौड़ा था?'], y_run: ['Long steps: it ran.', 'लंबे क़दम: वह दौड़ा।'], n_run: ['Short steps: it walked.', 'छोटे क़दम: वह चला।'],
  q_lame: ['Which doe is lame?', 'लँगड़ी हिरनी कौन-सी है?'], y_lame: ['One foot comes down softly.', 'एक पैर हल्का पड़ता है।'], n_lame: ['Even steps: she is sound.', 'बराबर क़दम: वह ठीक है।'], q_fawn: ['Which has a fawn with her?', 'किसके साथ छौना है?'], y_fawn: ['Small prints beside hers.', 'उसके पास छोटे निशान।'], n_fawn: ['She walks alone.', 'वह अकेली चली।'], n_fawn2: ['Two grown deer.', 'दो बड़े हिरन।'],
  q_rider: ['Where is a rider in the herd?', 'झुंड के साथ सवार कहाँ है?'], y_rider: ['Round hooves among the split.', 'फटे खुरों में गोल खुर।'], n_rider: ['Only cattle here.', 'यहाँ बस गाय-बैल हैं।'], q_many: ['Where did most of them go?', 'सबसे ज़्यादा कहाँ से गए?'], y_many: ['Many feet, one way.', 'बहुत पैर, एक ओर।'], n_many: ['Too few feet.', 'पैर कम हैं।'],
  q_alone: ['Which is one man alone?', 'अकेला आदमी कौन-सा है?'], y_alone: ['One pair of feet.', 'एक जोड़ी पैर।'], n_alone: ['More than one walked here.', 'यहाँ एक से अधिक चले।'],
  q_step: ['Which step comes next?', 'अगला क़दम कौन-सा?'], y_step: ['Just as a deer walks.', 'ठीक हिरन की चाल।'], n_back: ['That foot points back.', 'वह पैर उलटा है।'], n_far: ['Too far to the side.', 'बहुत किनारे पड़ा।'], n_same: ['The same foot twice.', 'वही पैर दो बार।'],
  q_pin: ['The cart is rocked. Which pin is loose?', 'गाड़ी हिलती है। ढीली कील कौन-सी?'], y_pin: ['It shook in its hole.', 'वह अपने छेद में हिली।'], n_pin: ['That one sits tight.', 'वह कसी हुई है।'], q_strap: ['Which strap is worn?', 'घिसा पट्टा कौन-सा है?'], y_strap: ['Worn through. Change it.', 'घिस गया। बदल दो।'], n_strap: ['That one will hold.', 'वह चलेगा।'], q_spoke: ['Which wheel has a crack?', 'किस पहिए में दरार है?'], y_spoke: ['A cracked spoke. Good eyes.', 'अरा चटका है। अच्छी नज़र।'], n_spoke: ['That wheel is sound.', 'वह पहिया ठीक है।'],
  q_ford: ['Where can the carts cross?', 'गाड़ियाँ कहाँ से पार होंगी?'], y_ford: ['Ripples over stones: shallow.', 'पत्थरों पर लहरें: उथला।'], n_ford: ['Smooth and dark: too deep.', 'शांत और गहरा रंग: बहुत गहरा।'],
  q_voice: ['Where does the man call?', 'आदमी कहाँ से पुकारता है?'], y_voice: ['One long call. It is him.', 'एक लंबी पुकार। वही है।'], n_voice: ['Short and quick: only frogs.', 'छोटी, तेज़ आवाज़: बस मेंढक।'],
  q_sunk: ['Find the wheel that sank.', 'धँसा हुआ पहिया खोजो।'], y_sunk: ['Sunk to the hub. It was here.', 'नाभि तक धँसा। यहीं हुआ था।'], n_flat: ['That one only fell off.', 'वह बस निकल गया था।'], n_broken: ['Broken, not sunk.', 'टूटा है, धँसा नहीं।'],
  q_rope: ['His banner: an elephant\'s rope.', 'उसकी ध्वजा: हाथी की रस्सी।'], y_rope: ['Karna\'s banner.', 'कर्ण की ध्वजा।'], n_altar: ['An altar: that was Drona\'s.', 'वेदी: वह द्रोण की थी।'], n_palm: ['A palm tree: that was Bhishma\'s.', 'ताड़: वह भीष्म की थी।'],
  q_bow: ['Find his broken bow.', 'उसका टूटा धनुष खोजो।'], y_bow: ['A great bow, broken.', 'बड़ा धनुष, टूटा हुआ।'], n_whole: ['That bow is whole.', 'वह धनुष साबुत है।'], n_spear: ['A broken spear.', 'टूटा भाला।'],
  // grapple: read him, answer
  h_men: ['Use his strength against him.', 'उसका ज़ोर उसी पर लगाओ।'], h_bull: ['Push against his head.', 'उसके सिर के उलटे ज़ोर लगाओ।'],
  pull: ['Pull', 'खींचो'], push: ['Push', 'धकेलो'], press: ['Press down', 'दबाओ'], left: ['Left', 'बाएँ'], right: ['Right', 'दाएँ'], down: ['Down', 'नीचे'],
  sees_push: ['He pushes!', 'वह धकेलता है!'], sees_pull: ['He pulls!', 'वह खींचता है!'], sees_low: ['He goes for your leg!', 'वह टाँग पकड़ता है!'],
  men_ok: ['Down he goes!', 'वह गिरा!'], men_push: ['He pushed. Pull him past you.', 'उसने धकेला। उसे खींचो।'], men_pull: ['He pulled. Push with him.', 'उसने खींचा। उसे धकेलो।'], men_low: ['He took your leg. Press him down.', 'उसने टाँग पकड़ी। उसे दबाओ।'], men_slow: ['Too slow. Watch his body.', 'देर हुई। उसका शरीर देखो।'],
  bull_ok: ['His head goes down.', 'उसका सिर झुका।'], bull_push: ['He swung left. Push right.', 'वह बाएँ घूमा। दाएँ धकेलो।'], bull_pull: ['He swung right. Push left.', 'वह दाएँ घूमा। बाएँ धकेलो।'], bull_low: ['He threw it up. Press down.', 'उसने सिर उछाला। नीचे दबाओ।'], bull_slow: ['Too slow. Watch his horns.', 'देर हुई। उसके सींग देखो।'],
  // dice: nuts counted by fours, and the hands
  h_dice: ['Take the handful that counts out in fours.', 'वह मुट्ठी लो जो चार-चार में पूरी हो।'], h_dice_count: ['He counts by fours...', 'वह चार-चार गिनता है...'], h_dice_watch: ['He counts. Watch the other man\'s hand!', 'गिनती हो रही है। दूसरे का हाथ देखो!'],
  dice_ok: ['None left. Krita: you win.', 'कुछ न बचा। कृत: तुम जीते।'], dice_1: ['One left. Kali: you lose.', 'एक बचा। कलि: तुम हारे।'], dice_2: ['Two left. You lose.', 'दो बचे। तुम हारे।'], dice_3: ['Three left. You lose.', 'तीन बचे। तुम हारे।'], dice_slow: ['Too slow. He took it.', 'देर हुई। उसने ले ली।'],
  dice_caught: ['Caught! A nut from his palm.', 'पकड़ा! हथेली से दाना।'], dice_slipped: ['He slipped a nut in. Watch his hand.', 'उसने दाना सरका दिया। हाथ देखो।'], dice_clean: ['His hand was empty. You lose.', 'उसका हाथ खाली था। तुम हारे।'],
  h_hands: ['Follow the nut.', 'दाने पर नज़र रखें।'], q_hands: ['Where is the nut?', 'दाना कहाँ है?'], hand_l: ['This hand', 'यह हाथ'], hand_r: ['That hand', 'वह हाथ'], sash: ['His belt', 'कमरबंद'],
  hands_ok: ['There it is.', 'यह रहा।'], hands_bad: ['No. Watch when his hands meet.', 'नहीं। हाथ मिलें तब देखो।'],
  // the fail card's tip after a lost game (fail_tips.js): by the question of the last lost round, else by the game and its picture
  t_q_dog: ['Look for toes and claws.', 'उँगलियाँ और नाखून देखो।'], t_q_run: ['Long steps mean it ran.', 'लंबे क़दम: वह दौड़ा।'], t_q_fresh: ['Sharp edges are fresh.', 'साफ़ किनारे: ताज़ा।'],
  t_q_away: ['The toes show the way.', 'आगे का सिरा राह दिखाता है।'], t_q_pin: ['Watch which pin shakes.', 'देखो, कौन-सी कील हिलती है।'], t_q_strap: ['Look for the torn strap.', 'फटा हुआ पट्टा खोजो।'],
  t_q_spoke: ['Look at every spoke, one by one.', 'हर अरा एक-एक कर देखो।'], t_pick: ['Look at all three first.', 'पहले तीनों को देखो।'],
  t_heave_iron: ['Let go when the iron is orange.', 'लोहा नारंगी हो, तब छोड़ो।'], t_heave_fit: ['Let go when hub and axle meet.', 'नाभि धुरी से मिले, तब छोड़ो।'], t_heave: ['Let go in the gold.', 'सुनहरे निशान में छोड़ो।'],
  t_beat: ['Strike when the ring closes.', 'घेरा सिमटे, तब मारो।'], t_steady: ['Hold, let go. Stay in the gold.', 'दबाओ, छोड़ो। सुनहरे में रखो।'], t_hush: ['Stop when it looks up.', 'वह सिर उठाए, तो रुको।'], t_hush_rope: ['Stop when he turns.', 'वह मुड़े, तो रुको।'],
  t_grapple: ['He pushes: pull. He pulls: push.', 'वह धकेले तो खींचो, खींचे तो धकेलो।'], t_grapple_bull: ['Push against his head.', 'उसके सिर के उलटे ज़ोर लगाओ।'],
  t_dice: ['Take what counts out in fours.', 'चार-चार में पूरी मुट्ठी लो।'], t_hands: ['Watch when his hands meet.', 'हाथ मिलें, तब देखो।'], t_recite: ['Say the words in order.', 'शब्द क्रम से बोलो।'],
};
// the tip for a lost game: 'q_dog' (a question of the pictures), 'heave_iron' (game_picture), 'recite'
export const lostTip = (lang, game) => { const k = ['t_' + game, 't_' + String(game).split('_')[0], /^q_/.test(game) ? 't_pick' : ''].find((x) => W[x]); return k ? sg(lang, k) : ''; };
export const sg = (lang, k, o) => {
  const v = W[k]; let s = v ? v[lang === 'hi' ? 1 : 0] : k;
  if (o) for (const [a, b] of Object.entries(o)) s = s.replace('{' + a + '}', b);
  return s;
};
export const SG_WORDS = W;
