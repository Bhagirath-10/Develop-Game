// What the people of the street say to the hero as he goes by (city_life.js): one short line now and then, English and
// Hindi, twelve words at most.  Our invention: the books have no such talk; plain town words, no names, nothing that gives
// the story away.  Also what each is called on the Talk button.
export const CITY_WORDS = {
  en: {
    greet: ['Peace be with you, archer.', 'Good day, sir.', 'May your day go well.', 'Going to the school of arms?', 'A fine day for walking.'],
    greet_morning: ['You are up early.', 'The sun is up. So are you!', 'A good morning to you.'],
    greet_evening: ['The lamps will be lit soon.', 'Go home before dark, friend.', 'What a red sky tonight.'],
    greet_night: ['Who goes there? Ah, only you.', 'Late to be out, friend.', 'Carry a lamp, sir. The lane is dark.'],
    elder: ['Walk slowly, child. The road stays.', 'In my day the wells were deeper.', 'Live long, my son.'],
    load: ['Mind the pot!', 'Heavy today. Let me by.', 'Still a long way with this load.', 'Make room, make room!'],
    child: ['Look, a real bow!', 'Catch me if you can!', 'Will you teach me to shoot?', 'Is your horse fast?'],
    guard: ['Keep the peace in the city.', 'Move along, friend.', 'No trouble at this gate.'],
    seller: ['Fresh today! Come and see!', 'Look closely. Looking costs nothing.', 'The best price in this street!', 'For you, half a measure more.'],
    buyer: ['Too dear, too dear.', 'He asks double. Do not pay it.', 'I will take two of these.'],
    herd: ['Come along, you lazy one.', 'Do not stand behind her. She kicks.', 'She gives good milk.'],
    way: ['You stand in my way, sir.', 'Do you mean to stand there all day?', 'Let me pass, friend.'],
    fear: ['Look away. That is him.', 'Do not hurt me.', 'Walk on. Say nothing to him.'],
    horse: ['What a horse!', 'Ride slowly here. Children play.', 'Mind the pots, rider!'],
    talk: ['And then the cow ate it all!', 'They say the king is tired.', 'My son wants to be an archer.', 'The river is high this year.', 'Grain is dear again.', 'Did you see the princes ride by?', 'She sings at every wedding.'],
  },
  hi: {
    greet: ['शांति हो, धनुर्धर।', 'नमस्ते, भाई।', 'आपका दिन शुभ हो।', 'गुरुकुल जा रहे हो?', 'आज घूमने का अच्छा दिन है।'],
    greet_morning: ['बड़े सवेरे निकले!', 'सूरज जागा, आप भी जागे!', 'सुप्रभात।'],
    greet_evening: ['अब दीपक जलने वाले हैं।', 'अँधेरे से पहले घर जाना, मित्र।', 'आज आकाश कितना लाल है।'],
    greet_night: ['कौन है? अच्छा, आप हैं।', 'इतनी रात को बाहर, मित्र?', 'दीपक साथ रखिए। गली अँधेरी है।'],
    elder: ['धीरे चलो, बेटा। रास्ता यहीं रहेगा।', 'हमारे समय में कुएँ गहरे थे।', 'जीते रहो, बेटा।'],
    load: ['घड़ा बचाना!', 'आज बोझ भारी है। रास्ता दो।', 'अभी बोझ लेकर दूर जाना है।', 'हटना भाई, हटना!'],
    child: ['देखो, सच्चा धनुष!', 'पकड़ सको तो पकड़ो!', 'मुझे बाण चलाना सिखाओगे?', 'आपका घोड़ा तेज़ है?'],
    guard: ['नगर में शांति रखना।', 'आगे बढ़ो, मित्र।', 'इस द्वार पर झगड़ा नहीं।'],
    seller: ['आज का ताज़ा माल! आइए, देखिए!', 'पास से देखिए। देखने का दाम नहीं।', 'इस गली का सबसे अच्छा दाम!', 'आपके लिए थोड़ा और।'],
    buyer: ['बहुत महँगा है।', 'दुगुना माँगता है। मत देना।', 'इनमें से दो दे दो।'],
    herd: ['चल, आलसी कहीं की।', 'इसके पीछे मत खड़े होना। लात मारती है।', 'यह अच्छा दूध देती है।'],
    way: ['आप रास्ते में खड़े हैं।', 'क्या दिन भर यहीं खड़े रहोगे?', 'मुझे जाने दो, मित्र।'],
    fear: ['नज़र फेर लो। वही है।', 'मुझे मत मारना।', 'चलते रहो। उससे कुछ मत कहो।'],
    horse: ['क्या घोड़ा है!', 'यहाँ धीरे चलाओ। बच्चे खेलते हैं।', 'सवार, घड़े बचाना!'],
    talk: ['फिर गाय सब खा गई!', 'कहते हैं राजा थक गए हैं।', 'मेरा बेटा धनुर्धर बनना चाहता है।', 'इस साल नदी चढ़ी हुई है।', 'अनाज फिर महँगा है।', 'राजकुमारों को जाते देखा?', 'वह हर विवाह में गाती है।'],
  },
};
// what he is called (the Talk button and the crier's lines): [English, Hindi for a man, Hindi for a woman]
export const CITY_NAMES = {
  man: ['Townsman', 'नगरवासी', 'नगरवासी'], woman: ['Townswoman', 'नगरवासिनी', 'नगरवासिनी'], old: ['Old man', 'बूढ़ा बाबा', 'बूढ़ी माँ'], child: ['Child', 'बालक', 'बालिका'], guard: ['City guard', 'नगर रक्षक', 'नगर रक्षक'],
  water: ['Water carrier', 'पनिहार', 'पनिहारिन'], basket: ['Basket seller', 'टोकरीवाला', 'टोकरीवाली'], porter: ['Porter', 'भारवाहक', 'भारवाहक'], wood: ['Wood gatherer', 'लकड़हारा', 'लकड़हारिन'], yoke: ['Yoke bearer', 'काँवरवाला', 'काँवरवाली'],
  cow: ['Cowherd', 'ग्वाला', 'ग्वालिन'], goat: ['Goatherd', 'गड़रिया', 'गड़रनी'], seller: ['Stall keeper', 'दुकानदार', 'दुकानदार'], buyer: ['Buyer', 'ग्राहक', 'ग्राहक'], sweeper: ['Housewife', 'गृहस्थ', 'गृहिणी'],
};
