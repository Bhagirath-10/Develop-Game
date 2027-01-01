// The words of the life after the fourteen endings (src/game/afterwards.js, game/world/afterwards.json; docs/design/28-endings.md part 4, E15), each
// as [English, Hindi].  All of it is [DESIGN].  Spoken (and recorded, voice_lines.mjs): street, later (people who pass him; `later`: once the way
// back out of a dark ending is gone to its end) and say, sayLater (the persons who stand there).  Everything else is read: the work of the day as
// [what the button says, what the side says when it is done], one list for each day's turn in afterwards.json; grow: what n days of work have made.
export const AU = {
  sleep: ['Sleep until morning', 'सुबह तक सोएँ'], rest: ['Rest until evening', 'शाम तक आराम करें'],
  home: ['Home', 'घर'], work: ['Work of the day', 'आज का काम'], back: ['A way back', 'लौटने की राह'],
  night: ['Come when it is dark.', 'अँधेरा होने पर आइए।'], again: ['Not yet. Try once more.', 'अभी नहीं। एक बार और।'], done: ['Done for today. Tomorrow again.', 'आज का काम पूरा। कल फिर।'],
  fight: ['Robbers at the gap!', 'दरार पर लुटेरे!'], lost: ['They got away. Come back later.', 'वे भाग निकले। बाद में फिर आइए।'],
  come: ['Walk with me', 'मेरे साथ चलो'], stay: ['Wait here', 'यहीं रुको'], talk: ['Talk', 'बात करें'], later: ['Years later', 'बरसों बाद'], opened: ['And one day he opened the door.', 'और एक दिन उसने द्वार खोल दिया।'], openedF: ['And one day she opened the door.', 'और एक दिन उसने द्वार खोल दिया।'],
};
export const AFTER_NAMES = {
  npc_x_after_young_guard: { en: 'Young guard', hi: 'युवा पहरेदार' }, npc_x_after_door_woman: { en: 'Woman at the door', hi: 'द्वार पर खड़ी स्त्री' }, npc_x_after_pilgrim: { en: 'Pilgrim', hi: 'तीर्थयात्री' }, npc_x_after_pilgrim_2: { en: 'Old pilgrim', hi: 'बूढ़ी यात्री' },
  npc_x_after_neighbour: { en: "Radha's neighbour", hi: 'राधा की पड़ोसन' }, npc_x_after_young_driver: { en: 'Young driver', hi: 'युवा सारथि' }, npc_x_after_key_girl: { en: 'Girl with the keys', hi: 'चाबियों वाली लड़की' },
  npc_x_after_washerwoman: { en: 'Washerwoman', hi: 'धोबिन' }, npc_x_after_wall_woman: { en: 'Woman at the wall', hi: 'दीवार के पास की स्त्री' }, npc_x_after_screen_girl: { en: 'Girl behind the screen', hi: 'परदे के पीछे की लड़की' }, npc_x_after_watcher: { en: 'Man with onions', hi: 'प्याज़ वाला आदमी' },
};
export const AW = {
  dharma: {
    place: ['The school of arms', 'गुरुकुल'],
    street: [['Teacher! Is it bows today, or wrestling?', 'गुरुजी! आज धनुष है या कुश्ती?']],
    say: { shanku: ['The boys oiled every bow. I found nothing to shout about.', 'लड़कों ने हर धनुष में तेल लगाया। डाँटने को कुछ मिला ही नहीं।'], titu: ['Three arrows, teacher. One went where I looked!', 'तीन तीर, गुरुजी। एक वहीं गया जहाँ मैंने देखा!'] },
    work: { title: ['The morning lesson', 'सुबह का पाठ'], days: [
      [[['Teach: how to fall', 'सिखाएँ: गिरना कैसे है'], ['They all fell well today. Nobody cried.', 'आज सब ठीक से गिरे। कोई नहीं रोया।']]],
      [[['Teach: hold still', 'सिखाएँ: स्थिर रहना'], ['Ten breaths with the bow up. Not one arm shook.', 'धनुष उठाकर दस साँसें। एक भी बाँह नहीं काँपी।']]],
      [[['Teach: watch the hands', 'सिखाएँ: हाथ पर नज़र'], ['They look at the hands now, not at the face.', 'अब वे चेहरा नहीं, हाथ देखते हैं।']]]] },
    grow: { 1: ['The Nishada boy hits the straw with one arrow of ten.', 'निषाद बालक के दस में से एक तीर पुआल पर लगता है।'], 3: ['The Nishada boy: four of ten.', 'निषाद बालक: दस में से चार।'], 6: ['The Nishada boy: seven of ten. He teaches the small ones.', 'निषाद बालक: दस में से सात। अब वह छोटों को सिखाता है।'], 10: ['The Nishada boy: ten of ten. He holds up both hands.', 'निषाद बालक: दस में से दस। वह दोनों हाथ उठाता है।'] },
  },
  kuru: {
    place: ['The palace gate', 'महल का द्वार'],
    street: [["Make way. That is the king's old spear.", 'रास्ता दो। ये राजा के पुराने भालाधारी हैं।']],
    say: { guard: ['All quiet, old father. The king asked if you had eaten.', 'सब शांत है, बाबा। राजा ने पूछा, आपने खाया या नहीं।'], kripa: ['You still stand straight. Good. The young king looks how you stand.', 'तुम अब भी सीधे खड़े हो। अच्छा है। युवा राजा देखते हैं कि तुम कैसे खड़े होते हो।'] },
    work: { title: ['The night watch', 'रात का पहरा'], days: [
      [[['Walk the round: west side', 'पहरा: पश्चिम की ओर'], ['West side: one cat. No friend of anybody.', 'पश्चिम: एक बिल्ली। किसी की सगी नहीं।']], [['Walk the round: east side', 'पहरा: पूर्व की ओर'], ['East side: a lamp in the kitchen. The cook cannot sleep.', 'पूर्व: रसोई में दीया। रसोइए को नींद नहीं।']], [['Watch who comes to the gate', 'देखें, द्वार पर कौन आता है'], ['Nobody passed with a hand in his cloth.', 'कपड़े में हाथ छिपाए कोई नहीं गुज़रा।']]],
      [[['Walk the round: east side', 'पहरा: पूर्व की ओर'], ['East side: quiet. You say the names of your men. All are there.', 'पूर्व: शांत। आप अपने साथियों के नाम लेते हैं। सब हैं।']], [['Look at the late cart', 'देर से आई गाड़ी देखें'], ['The driver has a knife and no seal of the house. He turns round.', 'गाड़ीवान के पास छुरा है, घर की मुहर नहीं। वह लौट जाता है।']], [['Stand until morning', 'सुबह तक खड़े रहें'], ['The night is over. Somebody brings warm milk.', 'रात पूरी हुई। कोई गरम दूध लाता है।']]]] },
    grow: { 4: ['The king rode out today, and the people stood quietly.', 'आज राजा सवारी पर निकले। लोग शांत खड़े रहे।'] },
  },
  soldier: {
    place: ["The potters' village", 'कुम्हारों का गाँव'],
    street: [['Come, sit! I am drinking from your crooked pot.', 'आओ, बैठो! मैं तुम्हारे टेढ़े घड़े से पी रहा हूँ।']],
    say: { gauri: ['More water, less strength. Clay is not a shield, son.', 'पानी ज़्यादा, ज़ोर कम। मिट्टी ढाल नहीं है, बेटा।'], kshema: ['I carried your bricks. Who carries my back?', 'मैंने तुम्हारी ईंटें ढोईं। मेरी कमर कौन ढोएगा?'], kmother: ['Kshema would have laughed at this pot. Sit with me, son.', 'क्षेम इस घड़े पर बहुत हँसता। मेरे पास बैठो, बेटा।'] },
    work: { title: ['A pot for today', 'आज का घड़ा'], days: [
      [[['Turn the wheel', 'चाक घुमाएँ'], ['Crooked again. It is sold before it is dry.', 'फिर टेढ़ा। सूखने से पहले ही बिक गया।']]],
      [[['Turn the wheel', 'चाक घुमाएँ'], ['Nearly straight. Gauri says nothing. She smiles.', 'लगभग सीधा। गौरी कुछ नहीं कहतीं। मुस्कुराती हैं।']], [['Set the pot at the new door', 'नए द्वार पर घड़ा रखें'], ['They pour the first water into it together.', 'वे मिलकर उसमें पहला पानी भरते हैं।']]]] },
    grow: { 3: ['One more house stands where the water was.', 'जहाँ पानी था, वहाँ एक और घर खड़ा है।'], 6: ['Two new houses. In the evening every door has a lamp.', 'दो नए घर। शाम को हर द्वार पर दीया।'] },
  },
  widows: {
    place: ['The field village', 'खेतों वाला गाँव'],
    street: [['Eat first. Then mend my roof.', 'पहले खाओ। फिर मेरी छत ठीक करना।']],
    say: { vimala: ['Nobody came in the night. Sit, the bread is hot.', 'रात में कोई नहीं आया। बैठिए, रोटी गरम है।'], suti: ['I still count riders in my sleep. Sit, the bread is hot.', 'मैं नींद में अब भी घुड़सवार गिनती हूँ। बैठिए, रोटी गरम है।'], ayasi: ['Two spears gave me three hoes. Nobody asked for the spears.', 'दो भालों से तीन कुदालें बनीं। भाले किसी ने नहीं माँगे।'] },
    work: { title: ['Work for the village', 'गाँव का काम'], days: [
      [[['Lift the roof beam', 'छत की कड़ी उठाएँ'], ['The beam is up. Bread for everyone.', 'कड़ी चढ़ गई। सबके लिए रोटी।']]],
      [[['Hold the post for Ayasi', 'अयसी के लिए खंभा थामें'], ['The post of the gate stands straight.', 'द्वार का खंभा सीधा खड़ा है।']]],
      [[['Guard the gap', 'दरार की रखवाली करें'], ['They run. The women did not even put the bread down.', 'वे भागे। स्त्रियों ने रोटी तक नीचे नहीं रखी।']]]] },
    grow: { 2: ['A new roof in the village.', 'गाँव में एक नई छत।'], 4: ['The first bench of the school. It is too high for everybody.', 'पाठशाला की पहली चौकी। सबके लिए ऊँची है।'], 6: ['Another roof. Somebody has married here.', 'एक और छत। यहाँ किसी का ब्याह हुआ है।'] },
  },
  ferry: {
    place: ['The big house', 'बड़ा घर'],
    street: [['Bow. Bow low. And spit when he is past.', 'झुको। और झुको। वह निकल जाए, तब थूकना।']],
    later: [['There is rice at his gate. Come, before he says no.', 'उसके द्वार पर भात मिल रहा है। चलो, मना करे उससे पहले।']],
    say: { pulina: ['The boats are full, master. So is the box.', 'नावें भरी हैं, मालिक। पेटी भी।'] },
    sayLater: { pulina: ['No toll, master? Then I will learn to say welcome.', 'कर नहीं लेंगे, मालिक? तो मैं स्वागत कहना सीखूँगा।'] },
    work: { title: ["The day's toll", 'आज का कर'], days: [[[['Take the toll', 'कर लें'], ['They pay. Nobody looks at you.', 'वे चुकाते हैं। आपकी ओर कोई नहीं देखता।']]]] },
    laterWork: { title: ['Rice at the gate', 'द्वार पर भात'], days: [[[['Carry out the sacks', 'बोरे बाहर लाएँ'], ['Forty bowls today. One child laughed.', 'आज चालीस कटोरे। एक बच्चा हँसा।']]]] },
    back: { title: ['The store is full', 'भंडार भरा है'], steps: [[['Open the store', 'भंडार खोलें'], ['The bar is off the door. The toll ends today.', 'द्वार की साँकल उतर गई। आज से कर बंद।']]] },
  },
  shadow: {
    place: ['A hut on the empty field', 'सूने मैदान पर एक झोंपड़ी'],
    street: [['Shut the door. It is him.', 'द्वार बंद करो। वही है।']],
    later: [['He mended the well rope. I saw him do it.', 'उसने कुएँ की रस्सी ठीक की। मैंने देखा।']],
    say: { door: ['Come in. The rice is warm. I do not ask your name.', 'भीतर आओ। भात गरम है। मैं तुम्हारा नाम नहीं पूछती।'] },
    work: { title: ['Wood from the field', 'मैदान की लकड़ी'], days: [[[['Pull out a broken wheel', 'टूटा पहिया निकालें'], ['A man buys the wood at night. He does not look up.', 'रात में एक आदमी लकड़ी ले जाता है। सिर नहीं उठाता।']]]] },
    back: { title: ['Seven deeds, seven names', 'सात काम, सात नाम'], steps: [
      [['Pour water and say a name', 'जल दें और एक नाम लें'], ['The first name. The river takes it. Six are left.', 'पहला नाम। नदी ने ले लिया। छह बाकी हैं।']],
      [['Set up a stone', 'एक पत्थर खड़ा करें'], ['A stone where he fell. Five are left.', 'जहाँ वह गिरा, वहाँ एक पत्थर। पाँच बाकी।']],
      [['Mend the rope of the well', 'कुएँ की रस्सी ठीक करें'], ['Somebody will drink here tomorrow. Four are left.', 'कल यहाँ कोई पानी पिएगा। चार बाकी।']],
      [["Turn a widow's furrow", 'एक विधवा का खेत जोतें'], ['You go before she wakes. Three are left.', 'वह जागे, उससे पहले आप चले जाते हैं। तीन बाकी।']],
      [['Lift the cart out', 'गाड़ी बाहर निकालें'], ['The carter says thank you, then sees your face. Two are left.', 'गाड़ीवान धन्यवाद कहता है, फिर चेहरा देखता है। दो बाकी।']],
      [['Fill the jars at the well', 'कुएँ पर घड़े भरें'], ['Full jars at a blind door. One is left.', 'एक अंधे के द्वार पर भरे घड़े। एक बाकी।']],
      [['Say the last name', 'आखिरी नाम लें'], ['Seven names. It does not undo anything. But one door in the city is open.', 'सात नाम। इससे कुछ मिटता नहीं। पर नगर में एक द्वार खुला है।']]] },
  },
  dogroad: {
    place: ['The last well, Gangadvara', 'आखिरी कुआँ, गंगाद्वार'],
    street: [["The old spear? He walked out after the king's dog. Nobody saw him again.", 'वह बूढ़ा भालाधारी? राजा के कुत्ते के पीछे चला गया। फिर किसी ने नहीं देखा।']],
    say: { pilgrim: ['Cold water, at the end of the road. Who are you, father?', 'राह के अंत में ठंडा पानी। आप कौन हैं, बाबा?'], pilgrim2: ['My bundle lies down at the bend. My knees will not go back for it.', 'मेरी गठरी नीचे मोड़ पर है। घुटने लौटने को तैयार नहीं।'] },
    work: { title: ['Who comes up the road', 'राह से कौन आया'], days: [
      [[['Draw water', 'पानी खींचें'], ['The rope is stiff with cold.', 'रस्सी ठंड से अकड़ी है।']], [['Give the water', 'पानी दें'], ['He tells you of a city where it never snows. You do not ask which.', 'वह ऐसे नगर की बात करता है जहाँ बर्फ़ नहीं गिरती। आप नाम नहीं पूछते।']]],
      [[['Take up the bundle', 'गठरी उठाएँ'], ['It is light. A comb, a child\'s sandal, a little rice.', 'हल्की है। एक कंघी, बच्चे की चप्पल, थोड़ा चावल।']], [['Give her the bundle', 'उसे गठरी दें'], ['She tells you whose sandal it is. The dog listens too.', 'वह बताती है, चप्पल किसकी है। कुत्ता भी सुनता है।']]]] },
    grow: { 5: ['On the road they now say: at the last well somebody is awake.', 'राह पर अब कहते हैं: आखिरी कुएँ पर कोई जागता है।'] },
  },
  lamps: {
    place: ['The river steps', 'नदी की सीढ़ियाँ'],
    street: [['There go the three. Count your honey jars!', 'वे तीनों जा रहे हैं। अपने शहद के घड़े गिन लो!']],
    say: { bhanu: ['Call, and I come. If my knees come too, that is their business.', 'पुकारो, मैं आ जाऊँगा। घुटने आएँ या नहीं, वे जानें।'], vasanti: ['I know one more door that they forgot to lock.', 'मुझे एक और दरवाज़ा पता है जिसे वे बंद करना भूल गए।'] },
    work: { title: ['One more small raid', 'एक और छोटी चढ़ाई'], days: [
      [[["Lift the cook's honey", 'रसोइए का शहद उठाएँ'], ['Not a sound. He hides it in the same place every year.', 'ज़रा भी आवाज़ नहीं। वह हर साल वहीं छिपाता है।']], [['Share it on the steps', 'सीढ़ियों पर बाँटें'], ['Bhanu takes most of it. Vasanti has counted.', 'भानु ने सबसे ज़्यादा लिया। वासंती ने गिना है।']]],
      [[['Set a lamp and read a name', 'दीया रखें और एक नाम पढ़ें'], ['One name more on the water. Nobody says anything for a while.', 'पानी पर एक नाम और। कुछ देर कोई नहीं बोलता।']]]] },
    grow: { 3: ['The cook has written on the jar: for the three.', 'रसोइए ने घड़े पर लिखा है: उन तीनों के लिए।'] },
  },
  song: {
    place: ["The sutas' quarter", 'सूतों का मोहल्ला'],
    street: [["Hm, hm... the sun's son gave it all away...", 'हूँ, हूँ... सूर्य के बेटे ने सब दे डाला...']],
    say: { son: ['You had his voice in your song today. Slower, and I can bear it.', 'आज आपके गीत में उनकी आवाज़ थी। थोड़ा धीरे गाइए, तो सह लूँगा।'], neighbour: ['Radha would have fed you first. So eat first, singer.', 'राधा पहले तुम्हें खिलाती। तो पहले खा लो, गायक।'] },
    work: { title: ['A song for bread', 'रोटी के लिए एक गीत'], days: [
      [[['Sing where he prayed', 'जहाँ वे प्रार्थना करते थे, वहाँ गाएँ'], ['They stand still, feet in the water.', 'वे पानी में पाँव रखे चुप खड़े हैं।']]],
      [[["Sing in the sutas' quarter", 'सूतों के मोहल्ले में गाएँ'], ['The old drivers sing the end louder than you.', 'बूढ़े सारथि अंत आपसे ऊँचा गाते हैं।']]],
      [[['Sing at the west gate', 'पश्चिमी द्वार पर गाएँ'], ['A lord\'s man says: sing of the winners. The children begin your verse again.', 'एक सामंत का आदमी कहता है: जीतने वालों का गाओ। बच्चे आपका पद फिर शुरू करते हैं।']]]] },
    grow: { 4: ['You hear it behind a wall, from somebody you never met.', 'एक दीवार के पीछे से वही गीत आता है, किसी अनजान से।'] },
  },
  golden: {
    place: ['The town house', 'नगर का घर'],
    street: [['Bow to the golden seat. And do not ask him for a true song.', 'सोने के आसन को प्रणाम करो। और उससे सच्चा गीत मत माँगना।']],
    later: [['Did you hear him at the steps? I cried like a child.', 'सीढ़ियों पर उसे सुना? मैं बच्चे की तरह रो पड़ा।']],
    say: { washer: ['He gave a cow for that song once. You were there, singer.', 'उस गीत पर उन्होंने कभी एक गाय दी थी। तुम वहीं थे, गायक।'], ashu: ['I do not know you. You wear too much gold.', 'मैं तुम्हें नहीं जानता। तुमने बहुत सोना पहना है।'] },
    sayLater: { ashu: ['I heard the second line. Sit down, you old fool.', 'दूसरी पंक्ति सुनी मैंने। बैठ जा, बूढ़े मूरख।'] },
    work: { title: ['A song for the lords', 'सामंतों के लिए गीत'], days: [[[['Play for the lords', 'सामंतों के लिए बजाएँ'], ['They throw gold. They were talking all the time.', 'वे सोना फेंकते हैं। सारे समय वे बातें करते रहे।']]]] },
    laterWork: { title: ['The true song', 'सच्चा गीत'], days: [[[["Sing in the sutas' quarter", 'सूतों के मोहल्ले में गाएँ'], ['Little money. Nobody talked.', 'पैसे थोड़े। पर कोई बोला नहीं।']]]] },
    back: { title: ['The second line', 'दूसरी पंक्ति'], steps: [
      [['Hum the old tune', 'पुरानी धुन गुनगुनाएँ'], ['The first line comes. Then nothing. Somebody still prays where he prayed: ask there.', 'पहली पंक्ति आती है। फिर कुछ नहीं। जहाँ वे प्रार्थना करते थे, वहाँ आज भी कोई आता है: वहाँ पूछें।']],
      [['Listen at the place of prayer', 'प्रार्थना की जगह सुनें'], ['A washerwoman hums it over her cloths. She has all of it. Go back to the steps.', 'एक धोबिन कपड़ों पर वही गुनगुनाती है। उसे पूरा याद है। सीढ़ियों पर लौटें।']],
      [['Sing it, once', 'एक बार गाएँ'], ['You sing it to the end. The drivers on the steps take off their turbans.', 'आप अंत तक गाते हैं। सीढ़ियों पर सारथि पगड़ी उतार लेते हैं।']]] },
  },
  race: {
    place: ['The stables', 'अश्वशाला'],
    street: [['Who won last winter? You or Ashu?', 'पिछले जाड़े में कौन जीता? तुम या आशु?']],
    say: { ashu: ['Your knee is worse than mine. So I won.', 'तेरा घुटना मेरे से बुरा है। तो जीता मैं।'], driver: ['Grandfather! The left mare listens to me now!', 'दादा! बाईं घोड़ी अब मेरी सुनती है!'] },
    work: { title: ['Teach the young ones', 'नए सारथियों को सिखाएँ'], days: [
      [[['Show how to calm a team', 'दिखाएँ: घोड़े कैसे शांत हों'], ['You say it softly. The horses hear it, and the boys too.', 'आप धीरे बोलते हैं। घोड़े सुनते हैं, और लड़के भी।']]],
      [[['Look over the chariots', 'रथों को जाँचें'], ['One loose pin. It was Ashu\'s, of course.', 'एक ढीली कील। आशु की ही थी।']]],
      [[['Drive in the yoke pin', 'जुए की कील ठोकें'], ['It will hold for the winter race.', 'जाड़े की दौड़ तक टिकेगी।']]]] },
    grow: { 3: ['The race on the arena road is open to you. Your boys have bet on you.', 'अखाड़े की सड़क पर दौड़ आपके लिए खुली है। लड़कों ने आप पर दाँव लगाया है।'] },
  },
  keys: {
    place: ["The women's house", 'अंतःपुर'],
    street: [['Ask Vasanti. She has the key, and the answer.', 'वासंती से पूछो। चाबी भी उसके पास है, जवाब भी।']],
    say: { subhadra: ['I heard your keys go past in the night. Then I slept.', 'रात में तुम्हारी चाबियों की आवाज़ सुनी। फिर मैं सो गई।'], girl: ['The long key sings, the short one lies. And the baker is in love!', 'लंबी चाबी गाती है, छोटी झूठ बोलती है। और नानबाई को प्रेम हो गया है!'] },
    work: { title: ['A riddle of the house', 'घर की एक पहेली'], days: [
      [[['Look into the ghee store', 'घी का भंडार देखें'], ['The cook\'s own dog ate well. He had forgotten the lid. Nobody is punished.', 'रसोइए का अपना कुत्ता मज़े में रहा। ढक्कन खुला था। किसी को दंड नहीं।']]],
      [[['Look at the lamp in the corridor', 'गलियारे का दीया देखें'], ['A maid reads at night. You give her oil of her own.', 'एक दासी रात को पढ़ती है। आप उसे अलग तेल देती हैं।']]],
      [[['Smell the milk at the gate', 'द्वार पर दूध सूँघें'], ['Only sour. But you looked, and everyone saw you look.', 'बस खट्टा है। पर आपने देखा, और सबने आपको देखते देखा।']]],
      [[['Find the key of the small door', 'छोटे द्वार की चाबी खोजें'], ['It hung where nobody looks: in the lock.', 'वहीं टँगी थी जहाँ कोई नहीं देखता: ताले में।']]]] },
    grow: { 3: ['Three girls now know every key by its sound.', 'अब तीन लड़कियाँ हर चाबी को आवाज़ से पहचानती हैं।'] },
  },
  names: {
    place: ['The house of names', 'नामों का घर'],
    street: [['Mother, is there a Dhruva on your wall?', 'माँ, आपकी दीवार पर कोई ध्रुव है?']],
    say: { widow: ['I come at every new moon. His name is still there.', 'मैं हर अमावस को आती हूँ। उसका नाम अब भी है।'] },
    work: { title: ['Somebody asks for a name', 'कोई एक नाम पूछता है'], days: [
      [[['Hear whom she looks for', 'सुनें, वह किसे खोजती है'], ['Dhruva. He drove for the camp, and his left hand was burnt. Ask in the royal stables.', 'ध्रुव। शिविर की गाड़ी चलाता था, बायाँ हाथ जला था। राजकीय अश्वशाला में पूछें।']], [['Ask for Dhruva', 'ध्रुव के बारे में पूछें'], ['The old groom knows the hand. He fell on the tenth day, bringing water.', 'बूढ़ा साईस उस हाथ को पहचानता है। दसवें दिन पानी लाते हुए गिरा।']], [['Write: Dhruva', 'लिखें: ध्रुव'], ['Dhruva. Red clay on white lime.', 'ध्रुव। सफ़ेद चूने पर लाल मिट्टी।']]],
      [[['Hear whom he looks for', 'सुनें, वह किसे खोजता है'], ['His sister Rohini cooked for the archers. Ask at the west gate.', 'उसकी बहन रोहिणी धनुर्धरों के लिए पकाती थी। पश्चिमी द्वार पर पूछें।']], [['Ask for Rohini', 'रोहिणी के बारे में पूछें'], ['She went back for the big pot. They still tell it at the gate.', 'वह बड़े बर्तन के लिए लौटी थी। द्वार पर आज भी बताते हैं।']], [['Write: Rohini', 'लिखें: रोहिणी'], ['Rohini. Her brother paints the last stroke.', 'रोहिणी। आखिरी रेखा उसका भाई खींचता है।']]],
      [[['Hear whom they look for', 'सुनें, वे किसे खोजते हैं'], ['Gopaka, a boatman with a loud laugh. Ask at the river steps.', 'गोपक, ऊँची हँसी वाला नाविक। नदी की सीढ़ियों पर पूछें।']], [['Ask for Gopaka', 'गोपक के बारे में पूछें'], ['He is alive! He has a boat in the south, and a loud wife.', 'वह जीवित है! दक्षिण में उसकी नाव है, और ऊँची आवाज़ वाली पत्नी।']], [['Wipe a name off the wall', 'दीवार से एक नाम मिटाएँ'], ['The best work of the year: one name less.', 'साल का सबसे अच्छा काम: एक नाम कम।']]],
      [[['Hear whom she looks for', 'सुनें, वह किसे खोजती है'], ['Her son wore a green thread on his wrist. Only the field can tell.', 'उसके बेटे की कलाई पर हरा धागा था। केवल मैदान बता सकता है।']], [['Search the field', 'मैदान में खोजें'], ['A green thread on a thorn bush. You take it with both hands.', 'काँटेदार झाड़ी पर हरा धागा। आप उसे दोनों हाथों से लेती हैं।']], [['Write: Madhava', 'लिखें: माधव'], ['Madhava. She ties the thread beside it.', 'माधव। वह पास में धागा बाँधती है।']]]] },
    grow: { 2: ['The wall is longer than the room. They begin on the next one.', 'दीवार कमरे से लंबी हो गई। अब दूसरी पर लिखते हैं।'] },
  },
  seller: {
    place: ['Behind the screen', 'परदे के पीछे'],
    street: [['Lower your voice. She is going past.', 'धीरे बोलो। वह जा रही है।']],
    later: [['She let the last girl go. I saw the girl run, laughing.', 'उसने आखिरी लड़की को भी जाने दिया। मैंने उसे हँसते हुए दौड़ते देखा।']],
    say: { girl1: ['The third cook has debts. That is all I heard, lady.', 'तीसरे रसोइए पर कर्ज़ है। मैंने बस इतना सुना, देवी।'], watcher: ['Me? I am only buying onions.', 'मैं? मैं तो बस प्याज़ खरीद रहा हूँ।'] },
    work: { title: ['A secret for sale', 'बिकाऊ भेद'], days: [
      [[['Sell what you heard', 'जो सुना, वह बेचें'], ['Good money. The man does not say thank you.', 'अच्छे पैसे। आदमी धन्यवाद नहीं कहता।']]],
      [[['Sell it at the gate', 'द्वार पर बेचें'], ['You know the price of every guard. They know that you know.', 'आपको हर पहरेदार का दाम पता है। उन्हें पता है कि आपको पता है।']]]] },
    laterWork: { title: ['A warning for nothing', 'बिना दाम की चेतावनी'], days: [
      [[['Warn the merchant', 'व्यापारी को चेताएँ'], ['He asks what it costs. Nothing. He does not believe it yet.', 'वह दाम पूछता है। कुछ नहीं। उसे अभी विश्वास नहीं होता।']]],
      [[['Warn the guard', 'पहरेदार को चेताएँ'], ['He changes the watch tonight. Somebody will not die.', 'वह आज रात पहरा बदलता है। कोई एक मरेगा नहीं।']]]] },
    back: { title: ['Three girls', 'तीन लड़कियाँ'], steps: [
      [['Let the first girl go', 'पहली लड़की को जाने दें'], ['She looks back twice. You hear less now.', 'वह दो बार मुड़कर देखती है। अब आप कम सुनती हैं।']],
      [['Let the second girl go', 'दूसरी लड़की को जाने दें'], ['Half the city is silent for you.', 'आधा नगर आपके लिए चुप हो गया।']],
      [['Let the last girl go', 'आखिरी लड़की को जाने दें'], ['Now you know no more than anyone. It is very quiet, and it is good.', 'अब आप उतना ही जानती हैं जितना सब। बहुत सन्नाटा है, और अच्छा है।']]] },
  },
};
// the small questions: what is asked, the right answer, two others; `no`: what follows a wrong one (he tries again)
export const ASKS = {
  cart: { q: ['A cart comes late. What do you look at first?', 'एक गाड़ी देर से आई है। पहले क्या देखेंगे?'], a: [['The hands of the driver', 'गाड़ीवान के हाथ'], ['The colour of the ox', 'बैल का रंग'], ['The stars', 'तारे']] },
  last: { q: ['The seventh name. What do you say after it?', 'सातवाँ नाम। उसके बाद क्या कहेंगे?'], a: [['I did it.', 'मैंने किया था।'], ['It was the war.', 'युद्ध था।'], ['I was told to.', 'मुझे आज्ञा मिली थी।']] },
  verse1: { q: ['"Who stood in the river with his hands raised..."', '"नदी में हाथ उठाए जो खड़ा था..."'], a: [['"...and sent nobody away with nothing."', '"...उसने किसी को खाली न लौटाया।"'], ['"...and counted what he gave."', '"...उसने अपना दिया गिना।"'], ['"...and waited for the king."', '"...वह राजा की राह देखता था।"']] },
  verse2: { q: ['"A driver\'s wife lifted him out of the water..."', '"सारथि की पत्नी ने उसे जल से उठाया..."'], a: [['"...and he was her son to the last day."', '"...और वह अंत तक उसी का बेटा रहा।"'], ['"...and sold the basket."', '"...और टोकरी बेच दी।"'], ['"...and he forgot her name."', '"...और वह उसका नाम भूल गया।"']] },
  verse3: { q: ['"They asked him for the armour he was born in..."', '"जन्म का कवच उन्होंने उससे माँगा..."'], a: [['"...he cut it off and gave it, smiling."', '"...उसने काटकर दे दिया, मुस्कुराते हुए।"'], ['"...he asked a good price for it."', '"...उसने अच्छा दाम माँगा।"'], ['"...he hid it under his bed."', '"...उसने उसे खाट के नीचे छिपाया।"']] },
  second: { q: ['"Who stood in the river with his hands raised..."', '"नदी में हाथ उठाए जो खड़ा था..."'], a: [['"...and sent nobody away with nothing."', '"...उसने किसी को खाली न लौटाया।"'], ['"...and fell down like a fool."', '"...वह मूरख-सा गिर पड़ा।"'], ['"...and bowed to the winners."', '"...वह जीतने वालों के आगे झुका।"']] },
  court: { q: ['The lords want the old song. Which one?', 'सामंत वही पुराना गीत चाहते हैं। कौन-सा?'], a: [['The one they paid for', 'जिसके उन्होंने पैसे दिए'], ['The true one', 'सच्चा वाला'], ['None', 'कोई नहीं']] },
  ghee: { q: ['The ghee is gone. The dog did not bark. Who was it?', 'घी गायब है। कुत्ता नहीं भौंका। कौन था?'], a: [['The dog', 'कुत्ता'], ['A robber from the road', 'राह का लुटेरा'], ['A ghost', 'भूत']] },
  lamp: { q: ['Every night one lamp burns too long. What do you look for?', 'हर रात एक दीया देर तक जलता है। क्या खोजेंगी?'], a: [['Leaves with writing on them', 'लिखे हुए पत्ते'], ['A hole in the roof', 'छत में छेद'], ['A bigger lamp', 'बड़ा दीया']] },
  milk: { q: ['A jug smells strange. What first?', 'एक घड़े से अजीब गंध है। पहले क्या?'], a: [['Nobody drinks from it', 'इसमें से कोई न पिए'], ['Ask who is thirsty', 'पूछें, प्यास किसे है'], ['Add honey', 'शहद मिलाएँ']] },
  door: { q: ['The key of the small door is lost. Where do you look?', 'छोटे द्वार की चाबी खो गई है। कहाँ देखेंगी?'], a: [['In the door', 'द्वार में ही'], ['In the river', 'नदी में'], ['At the king\'s table', 'राजा की थाली के पास']] },
  sell1: { q: ['Two men want the same secret. What do you say?', 'दो आदमी एक ही भेद चाहते हैं। क्या कहेंगी?'], a: [['To each: the other pays more', 'दोनों से: दूसरा ज़्यादा दे रहा है'], ['The truth', 'सच'], ['Nothing', 'कुछ नहीं']] },
  sell2: { q: ['The guard asks who told you. What do you say?', 'पहरेदार पूछता है, किसने बताया। क्या कहेंगी?'], a: [['You did', 'तुमने'], ['My girl', 'मेरी लड़की ने'], ['The wind', 'हवा ने']] },
};
