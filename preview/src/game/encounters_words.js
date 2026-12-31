// The words of the chance meetings of free roam (encounters.js), English and Hindi.  Short and plain: a title of
// two or three words, lines of at most twelve words, one-word buttons, toasts of at most five words.
//   t      the meeting's name (the deed log, the "Your path" page)
//   say    the first words when the hero comes near (one line each speaker; [speaker role, text])
//   a, b   the two buttons;  ra, rb  what is said after each;  ta, tb  the toast
//   why_*  the Dharma feed's reason (at most five words)
export const ENC_W = {
  en: {
    prompt: 'Talk', close: 'Close', why_away: 'walked past a cry', dismount: 'Get off your horse', not_enough: 'Not enough gold', they_left: 'They got away',
    names: {
      brahmin: 'Brahmin', raider: 'Raider', old_man: 'Old man', pilgrim: 'Pilgrim', herd_boy: 'Herd boy', wrestler: 'Wrestler',
      woman: 'Woman', farmer: 'Farmer', farmer2: 'Other farmer', bard: 'Bard', groom: 'Groom', dancer: 'Dancer', merchant: 'Merchant', bandit: 'Bandit', onlooker: 'Onlooker',
    },
    stir: 'Something here',
    raiders: {
      t: 'Cattle raid', say: [['brahmin', 'Help! They are driving off my cows!'], ['raider', 'Walk on, soldier. Not your cows.']],
      a: 'Fight', b: 'Leave', ra: 'My cows! Bless you, son.', rb: 'Gone… all my cows.', ta: 'Cows saved', tb: 'You walked on',
      why_a: 'saved a Brahmin’s cows', why_b: 'left a Brahmin robbed',
    },
    old_man: {
      t: 'The old man', say: [['old_man', 'Son, give an old man something.']],
      a: 'Give', b: 'Refuse', ra: 'You gave freely. Remember this day.', rb: 'So be it.', ta: 'He blessed you', tb: 'He walked away',
      ra0: 'You have nothing, yet you stopped. Bless you.',
      why_a: 'gave to a stranger', why_b: 'turned away an elder',
    },
    pilgrims: {
      t: 'The pilgrims', say: [['pilgrim', 'Guard us through the woods? We pay well.']],
      a: 'Escort', b: 'Refuse', ra: 'Now! Take his gold!', rb: 'Your loss, warrior.', ta: 'They were dacoits!', tb: 'They walked off',
      won: 'Dacoits beaten', why_a: 'beat the false pilgrims',
    },
    dogs: {
      t: 'Wild dogs', say: [['herd_boy', 'Dogs! They will kill my goats!']],
      a: 'Chase', b: 'Leave', ra: 'They ran! Thank you, sir!', rb: 'My goat! No!', ta: 'Dogs chased off', tb: 'A goat is lost',
      why_a: 'saved a boy’s goats', why_b: 'left a boy alone',
    },
    wrestler: {
      t: 'Open challenge', say: [['wrestler', 'Who will face me? Two nishka to the winner!']],
      a: 'Wrestle', b: 'Decline', ra: 'Ha! Fists only. Come!', rb: 'Afraid? Ha!', ta: 'Bout begins', tb: 'The crowd laughs',
      won: 'You won the bout', lost: 'You lost the bout', why_won: 'won a fair bout',
    },
    snake: {
      t: 'Snake at the well', say: [['woman', 'A cobra! At the well! Help!']],
      a: 'Lift', b: 'Kill', ra: 'You spared the naga. Good.', rb: 'It is dead. Thank you.', ta: 'Snake set free', tb: 'Snake killed',
      why_a: 'spared a naga', why_b: 'killed a naga',
    },
    quarrel: {
      t: 'Boundary quarrel', say: [['farmer', 'He moved the boundary stone!'], ['farmer2', 'Liar! It was always there!']],
      a: 'Judge', b: 'Bribe', ra: 'Fair. We will share the line.', rb: 'Here. Say the field is mine.', ta: 'Quarrel settled', tb: 'You took a bribe',
      why_a: 'judged a quarrel fairly', why_b: 'took a bribe',
    },
    fire: {
      t: 'Hay fire', say: [['farmer', 'Fire! The hay is burning! Water!']],
      a: 'Help', b: 'Leave', ra: 'It is out. You saved us.', rb: 'All our hay…', ta: 'Fire put out', tb: 'The hay is gone',
      why_a: 'fought a fire', why_b: 'let a farm burn',
    },
    bard: {
      t: 'The bard', say: [['bard', 'I sing of the Sainik who ran from a fight!']],
      a: 'Correct', b: 'Pay', ra: 'Oh! Then I sing it true.', rb: 'For gold, you killed a hundred!', ta: 'He sings it true', tb: 'A grand song',
      why_a: 'told the truth', why_b: 'bought a false song',
    },
    wedding: {
      t: 'Wedding party', say: [['groom', 'Join us, warrior! Dance with us!']],
      a: 'Dance', b: 'Push', ra: 'Ha! Take a sweet, friend!', rb: 'Hey! Rude man!', ta: 'You danced', tb: 'You pushed through',
      why_a: 'shared a wedding joy', why_b: 'shoved a wedding party',
    },
    merchant: {
      t: 'Caravan attack', say: [['merchant', 'Bandits! Save my cart!'], ['bandit', 'Stay out of this!']],
      a: 'Defend', b: 'Loot', ra: 'You saved my goods! Take this.', rb: 'Thief! You are no better!', ta: 'Cart saved', tb: 'You robbed a merchant',
      why_a: 'saved a merchant', why_b: 'robbed a merchant',
    },
  },
  hi: {
    prompt: 'बात', close: 'बंद', why_away: 'पुकार अनसुनी की', dismount: 'घोड़े से उतरो', not_enough: 'सोना कम है', they_left: 'वे भाग गए',
    names: {
      brahmin: 'ब्राह्मण', raider: 'लुटेरा', old_man: 'बूढ़ा', pilgrim: 'यात्री', herd_boy: 'चरवाहा', wrestler: 'मल्ल',
      woman: 'स्त्री', farmer: 'किसान', farmer2: 'दूसरा किसान', bard: 'सूत', groom: 'दूल्हा', dancer: 'नर्तक', merchant: 'व्यापारी', bandit: 'डाकू', onlooker: 'दर्शक',
    },
    stir: 'कुछ हलचल',
    raiders: {
      t: 'गौ-हरण', say: [['brahmin', 'बचाओ! वे मेरी गायें ले जा रहे हैं!'], ['raider', 'आगे बढ़ो, सैनिक। गायें तुम्हारी नहीं।']],
      a: 'लड़ो', b: 'जाओ', ra: 'मेरी गायें! जीते रहो, बेटा।', rb: 'सब गायें गईं…', ta: 'गायें बचीं', tb: 'तुम आगे बढ़ गए',
      why_a: 'ब्राह्मण की गायें बचाईं', why_b: 'ब्राह्मण को लुटने दिया',
    },
    old_man: {
      t: 'बूढ़ा', say: [['old_man', 'बेटा, बूढ़े को कुछ दे दो।']],
      a: 'दो', b: 'मना', ra: 'खुले मन से दिया। यह दिन याद रखना।', rb: 'जैसी इच्छा।', ta: 'आशीर्वाद मिला', tb: 'वह चला गया',
      ra0: 'तुम्हारे पास कुछ नहीं, फिर भी रुके। जीते रहो।',
      why_a: 'अनजान यात्री को दान दिया', why_b: 'बूढ़े को लौटाया',
    },
    pilgrims: {
      t: 'तीर्थयात्री', say: [['pilgrim', 'वन पार करा दोगे? अच्छा दाम देंगे।']],
      a: 'साथ चलो', b: 'मना', ra: 'अभी! इसका सोना लूटो!', rb: 'तुम्हारा घाटा, योद्धा।', ta: 'वे डाकू थे!', tb: 'वे चले गए',
      won: 'डाकू हारे', why_a: 'नकली यात्रियों को हराया',
    },
    dogs: {
      t: 'जंगली कुत्ते', say: [['herd_boy', 'कुत्ते! मेरी बकरियाँ मार देंगे!']],
      a: 'भगाओ', b: 'जाओ', ra: 'भाग गए! धन्यवाद!', rb: 'मेरी बकरी! नहीं!', ta: 'कुत्ते भागे', tb: 'एक बकरी गई',
      why_a: 'बालक की बकरियाँ बचाईं', why_b: 'बालक को अकेला छोड़ा',
    },
    wrestler: {
      t: 'खुली चुनौती', say: [['wrestler', 'कौन लड़ेगा मुझसे? जीतने वाले को दो निष्क!']],
      a: 'कुश्ती', b: 'मना', ra: 'हा! केवल मुक्के। आओ!', rb: 'डर गए? हा!', ta: 'कुश्ती शुरू', tb: 'भीड़ हँसी',
      won: 'तुम जीते', lost: 'तुम हारे', why_won: 'सच्ची कुश्ती जीती',
    },
    snake: {
      t: 'कुएँ पर साँप', say: [['woman', 'नाग! कुएँ पर! बचाओ!']],
      a: 'उठाओ', b: 'मारो', ra: 'नाग को छोड़ दिया। अच्छा किया।', rb: 'मर गया। धन्यवाद।', ta: 'नाग छोड़ा', tb: 'नाग मारा',
      why_a: 'नाग को जीवन दिया', why_b: 'नाग को मारा',
    },
    quarrel: {
      t: 'मेड़ का झगड़ा', say: [['farmer', 'इसने मेड़ का पत्थर खिसकाया!'], ['farmer2', 'झूठ! पत्थर वहीं था!']],
      a: 'न्याय', b: 'घूस', ra: 'ठीक है। मेड़ बाँट लेंगे।', rb: 'लो। कहो खेत मेरा है।', ta: 'झगड़ा सुलझा', tb: 'तुमने घूस ली',
      why_a: 'सच्चा न्याय किया', why_b: 'घूस ली',
    },
    fire: {
      t: 'भूसे में आग', say: [['farmer', 'आग! भूसा जल रहा है! पानी!']],
      a: 'सहायता', b: 'जाओ', ra: 'बुझ गई। तुमने बचा लिया।', rb: 'सारा भूसा…', ta: 'आग बुझी', tb: 'भूसा जल गया',
      why_a: 'आग बुझाई', why_b: 'खेत जलने दिया',
    },
    bard: {
      t: 'सूत', say: [['bard', 'मैं उस सैनिक का गीत गाता हूँ जो युद्ध से भागा!']],
      a: 'सुधारो', b: 'दाम', ra: 'अच्छा! तो सच गाऊँगा।', rb: 'सोने के लिए, तुमने सौ मारे!', ta: 'सच्चा गीत', tb: 'बड़ा गीत',
      why_a: 'सच कहा', why_b: 'झूठा गीत ख़रीदा',
    },
    wedding: {
      t: 'बारात', say: [['groom', 'आओ योद्धा! हमारे साथ नाचो!']],
      a: 'नाचो', b: 'धकेलो', ra: 'हा! मिठाई लो, मित्र!', rb: 'अरे! कैसा रूखा आदमी है!', ta: 'तुम नाचे', tb: 'तुमने धक्का दिया',
      why_a: 'विवाह की ख़ुशी बाँटी', why_b: 'बारात को धकेला',
    },
    merchant: {
      t: 'सार्थ पर आक्रमण', say: [['merchant', 'डाकू! मेरी गाड़ी बचाओ!'], ['bandit', 'दूर रहो!']],
      a: 'बचाओ', b: 'लूटो', ra: 'मेरा माल बच गया! यह लो।', rb: 'चोर! तुम भी वैसे ही!', ta: 'गाड़ी बची', tb: 'तुमने व्यापारी को लूटा',
      why_a: 'व्यापारी को बचाया', why_b: 'व्यापारी को लूटा',
    },
  },
};
