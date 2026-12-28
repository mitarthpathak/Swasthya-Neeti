/**
 * Danger-sign detection.
 *
 * Plain keyword rules, deliberately not AI: they run instantly, give the same
 * answer every time, and work in the browser with no internet. They only ever
 * raise the urgency of a message. Finding nothing means "no danger sign was
 * spotted in these words", never "this person is fine".
 *
 * Used by the browser (instant warning while offline) and by the server
 * (steers the AI and is saved with the message).
 */

/** @typedef {'none' | 'routine' | 'urgent' | 'emergency'} Urgency */
/** @typedef {{ id: string, level: 'urgent' | 'emergency', guide: string | null }} TriageMatch */

const ORDER = ['none', 'routine', 'urgent', 'emergency'];

/**
 * `latin` patterns match English and Hindi/Hinglish typed in Latin letters.
 * `native` patterns are matched as plain substrings, because word boundaries
 * do not work in Indic scripts.
 * `guide` is the id of the matching page in the first aid guide.
 */
export const RULES = [
  {
    id: 'chest_pain',
    level: 'emergency',
    guide: 'heart-attack',
    latin: [
      /\bheart attack\b/,
      /\bchest (is |feels )?(very |really )?(pain\w*|tight\w*|pressure|hurt\w*|heavy|heaviness)\b/,
      /\b(pain|tightness|pressure|heaviness) (in|on|across) (my |the |his |her |their )?(left |right )?chest\b/,
      /\b(chhati|chati|chaati|seene|sine|seena)\s?(me|mein|main|mai)?\s*(bahut |bohot |tez )?(dard|jakdan|dabav|bhari)/,
    ],
    native: [
      'छाती में दर्द',
      'सीने में दर्द',
      'छाती में बहुत दर्द',
      'सीने में बहुत दर्द',
      'सीने में जकड़न',
      'दिल का दौरा',
      'हार्ट अटैक',
      'বুকে ব্যথা',
      'বুকে ব্যাথা',
      'छातीत दुख',
      'छातीत वेदना',
      'छातीत कळ',
      'நெஞ்சு வலி',
      'நெஞ்சுவலி',
      'மார்பு வலி',
      'ఛాతీ నొప్పి',
      'ఛాతి నొప్పి',
      'ఛాతీలో నొప్పి',
      'గుండె నొప్పి',
      'గుండెపోటు',
      'છાતીમાં દુખ',
      'છાતીમાં દુઃખ',
      'ಎದೆ ನೋವು',
      'ಎದೆನೋವು',
      'ਛਾਤੀ ਵਿੱਚ ਦਰਦ',
      'ਛਾਤੀ ਵਿਚ ਦਰਦ',
      'നെഞ്ചുവേദന',
      'നെഞ്ച് വേദന',
      'നെഞ്ചു വേദന',
    ],
  },
  {
    id: 'breathing',
    level: 'emergency',
    guide: 'breathing',
    latin: [
      /\b(can ?no?t|can'?t|cannot|unable to|not able to|struggling to|hard to|difficult to) breathe?\b/,
      /\b(trouble|difficulty|problem|problems) (in |with )?breathing\b/,
      /\bbreathing (is )?(very )?(difficult\w*|trouble|problem|hard|fast|stopped)\b/,
      /\b(short|shortness) of breath\b/,
      /\bbreathless(ness)?\b/,
      /\bnot breathing\b/,
      /\b(stopped|stop|stops) breathing\b/,
      /\b(lips?|face|fingers) (are |is |has |have )?(turn\w* |gone |going )?blue\b/,
      /\bsa+ns\s?(lene me|lene mein|nahi|nahin|phool|ful|ruk)/,
      /\bdam ghut/,
    ],
    native: [
      'सांस लेने में',
      'साँस लेने में',
      'सांस नहीं',
      'साँस नहीं',
      'सांस फूल',
      'साँस फूल',
      'दम घुट',
      'सांस रुक',
      'साँस रुक',
      'শ্বাসকষ্ট',
      'শ্বাস নিতে কষ্ট',
      'শ্বাস নিতে পার',
      'श्वास घ्यायला त्रास',
      'श्वास घेता येत नाही',
      'श्वास घेण्यास त्रास',
      'மூச்சு விட',
      'மூச்சுத் திணறல்',
      'மூச்சுத்திணறல்',
      'மூச்சு திணறல்',
      'ఊపిరి ఆడ',
      'ఊపిరి పీల్చ',
      'శ్వాస తీసుకో',
      'શ્વાસ લેવામાં',
      'શ્વાસ નથી',
      'શ્વાસ ચઢ',
      'ಉಸಿರಾಟದ ತೊಂದರೆ',
      'ಉಸಿರಾಡಲು',
      'ಉಸಿರಾಟಕ್ಕೆ',
      'ਸਾਹ ਲੈਣ ਵਿੱਚ',
      'ਸਾਹ ਲੈਣ ਵਿਚ',
      'ਸਾਹ ਨਹੀਂ',
      'ਸਾਹ ਚੜ੍ਹ',
      'ശ്വാസംമുട്ട',
      'ശ്വാസം മുട്ട',
      'ശ്വാസതടസ്സ',
      'ശ്വസിക്കാൻ',
    ],
  },
  {
    id: 'choking',
    level: 'emergency',
    guide: 'choking',
    latin: [
      /\bchok(ing|ed)\b/,
      /\b(stuck|lodged) in (his |her |the |my |their )?(throat|windpipe)\b/,
      /\bgale (me|mein) (kuch |kuchh )?(atak|fas|phas)/,
    ],
    native: ['गले में अटक', 'गले में फंस', 'गले में फँस'],
  },
  {
    id: 'unconscious',
    level: 'emergency',
    guide: 'unconscious',
    latin: [
      /\bunconscious(ness)?\b/,
      /\b(lost|losing|loss of) consciousness\b/,
      /\b(not|isn'?t) (responding|waking up|responsive)\b/,
      /\b(won'?t|will not|can ?not|can'?t) wake (up|him|her|them)?/,
      /\bunresponsive\b/,
      /\b(has |have |had |just |he |she )?(passed out|fainted|collapsed)\b/,
      /\b(behosh|behos)/,
    ],
    native: [
      'बेहोश',
      'होश नहीं',
      'होश खो',
      'অজ্ঞান',
      'জ্ঞান হারা',
      'बेशुद्ध',
      'மயக்கமடை',
      'மயங்கி',
      'நினைவிழ',
      'சுயநினைவு',
      'స్పృహ',
      'બેભાન',
      'ಪ್ರಜ್ಞೆ ತಪ್ಪ',
      'ಪ್ರಜ್ಞಾಹೀನ',
      'ಪ್ರಜ್ಞೆ ಇಲ್ಲ',
      'ਬੇਹੋਸ਼',
      'ബോധം പോ',
      'ബോധരഹിത',
      'ബോധമില്ല',
      'ബോധം കെട്ട',
    ],
  },
  {
    id: 'seizure',
    level: 'emergency',
    guide: 'seizure',
    latin: [
      /\bseizures?\b/,
      /\bconvulsi(on|ons|ng)\b/,
      /\bepilep\w+ (attack|fit)\b/,
      /\b(having|had|getting) (a )?fits?\b/,
      /\bmirgi\b/,
      /\bdaur[ae] pad/,
    ],
    native: [
      'दौरा पड़',
      'दौरे पड़',
      'मिर्गी',
      'खिंचुनि',
      'খিঁচুনি',
      'फिट आली',
      'झटके येत',
      'आकडी',
      'வலிப்பு',
      'మూర్ఛ',
      'ఫిట్స్',
      'આંચકી',
      'ખેંચ આવ',
      'ಮೂರ್ಛೆ',
      'ಫಿಟ್ಸ್',
      'ಸೆಳೆತ',
      'ਦੌਰਾ ਪ',
      'ਦੌਰੇ ਪ',
      'അപസ്മാര',
      'ചുഴലി',
    ],
  },
  {
    id: 'stroke',
    level: 'emergency',
    guide: 'stroke',
    latin: [
      /\b(having|had|has|have|possible|like|be|brain) (a )?stroke\b/,
      /\bface (is )?(droop\w*|twisted|crooked)\b/,
      /\bslurr(ed|ing)( speech)?\b/,
      /\b(can ?not|can'?t|unable to|sudden\w* (can'?t|cannot)) (speak|talk|move (my |his |her |the )?(arm|leg|hand|side|body))\b/,
      /\b(one|left|right) side (of (the |my |his |her )?(body|face) )?(is |has gone |has become |went |gone )?(weak|numb|paraly[sz]ed)\b/,
      /\bsudden\w* (weakness|numbness|paralysis|confusion|loss of vision)\b/,
      /\blakwa\b/,
      /\b(muh|munh) (tedha|tirchha)/,
    ],
    native: [
      'लकवा',
      'मुंह टेढ़ा',
      'मुँह टेढ़ा',
      'पक्षाघात',
      'পক্ষাঘাত',
      'স্ট্রোক',
      'अर्धांगवायू',
      'பக்கவாத',
      'పక్షవాత',
      'લકવો',
      'ಪಾರ್ಶ್ವವಾಯು',
      'ਅਧਰੰਗ',
      'പക്ഷാഘാത',
      'തളർവാത',
    ],
  },
  {
    id: 'bleeding',
    level: 'emergency',
    guide: 'bleeding',
    latin: [
      /\b(bleeding|blood) (is )?(not|won'?t|doesn'?t|isn'?t) stop\w*/,
      /\b(heavy|severe|lots? of|too much|a lot of|uncontroll\w+|nonstop) (bleeding|blood)\b/,
      /\bbleeding (heavily|a lot|badly|too much|very much)\b/,
      /\b(vomit\w*|throwing up|cough\w*|spitting) (up )?(of )?(some )?blood\b/,
      /\bblood in (my |the |his |her )?vomit\b/,
      /\bkhoo?n (nahi|nahin) ruk/,
      /\b(bahut|bohot) (zyada )?khoo?n\b/,
      /\bkhoo?n ki ulti\b/,
    ],
    native: [
      'खून नहीं रुक',
      'ख़ून नहीं रुक',
      'बहुत खून',
      'बहुत ज्यादा खून',
      'खून की उल्टी',
      'রক্ত বন্ধ হচ্ছে না',
      'প্রচুর রক্ত',
      'অনেক রক্ত',
      'रक्त थांबत नाही',
      'खूप रक्त',
      'रक्तस्राव',
      'रक्तस्त्राव',
      'இரத்தம் நிற்க',
      'ரத்தம் நிற்க',
      'அதிக இரத்த',
      'அதிக ரத்த',
      'రక్తం ఆగ',
      'తీవ్ర రక్తస్రావం',
      'ఎక్కువ రక్తం',
      'લોહી બંધ નથી',
      'ખૂબ લોહી',
      'ರಕ್ತ ನಿಲ್ಲ',
      'ತುಂಬಾ ರಕ್ತ',
      'ರಕ್ತಸ್ರಾವ',
      'ਖੂਨ ਨਹੀਂ ਰੁਕ',
      'ਬਹੁਤ ਖੂਨ',
      'രക്തം നിൽക്കു',
      'രക്തസ്രാവ',
      'ധാരാളം രക്തം',
    ],
  },
  {
    id: 'poisoning',
    level: 'emergency',
    guide: 'poisoning',
    latin: [
      /\b(drank|drunk|swallowed|ate|eaten|consumed|took|taken|had) (some |a |the |any )?(poison|pesticide|insecticide|kerosene|acid|bleach|phenyl|rat (poison|killer)|too many (pills|tablets)|batter(y|ies))\b/,
      /\bpoison(ed|ing)\b/,
      /\boverdos(e|ed|ing)\b/,
      /\b(zeher|zehar|jahar|keetnashak)\b/,
    ],
    exclude: /\bfood poison(ing|ed)?\b/g,
    native: [
      'ज़हर',
      'जहर',
      'कीटनाशक',
      'বিষ খে',
      'विष प्यायल',
      'विष घेत',
      'विषबाधा',
      'விஷம்',
      'విషం',
      'ઝેર પી',
      'ઝેર ખા',
      'ವಿಷ ಕುಡಿ',
      'ವಿಷ ಸೇವ',
      'ਜ਼ਹਿਰ',
      'ਜਹਿਰ',
      'വിഷം കഴി',
      'വിഷം കുടി',
    ],
  },
  {
    id: 'snakebite',
    level: 'emergency',
    guide: 'snakebite',
    latin: [
      /\bsnake ?-?(bite|bites|bit|bitten)\b/,
      /\bbit(ten)? by (a |an |the )?(\w+ )?snake\b/,
      /\bsnake (has |just )?(bit|bitten)\b/,
      /\bsa+n?p ne (kat|kaat|das)/,
      /\bsa+n?p (kat|kaat)/,
      /\bscorpion (sting|stung|bite)\b/,
    ],
    native: [
      'सांप ने',
      'साँप ने',
      'सांप का',
      'साँप का',
      'सर्पदंश',
      'সাপে কাম',
      'সাপ কাম',
      'সাপে কেট',
      'साप चाव',
      'सापाने',
      'பாம்பு கடி',
      'பாம்பு கடித்த',
      'பாம்புக்கடி',
      'పాము కాటు',
      'పాము కరి',
      'સાપ કરડ',
      'સાપે ડંખ',
      'સાપે કરડ',
      'ಹಾವು ಕಚ್ಚ',
      'ಹಾವು ಕಡಿ',
      'ਸੱਪ ਨੇ',
      'ਸੱਪ ਲੜ',
      'പാമ്പ് കടി',
      'പാമ്പു കടി',
      'പാമ്പുകടി',
    ],
  },
  {
    id: 'self_harm',
    level: 'emergency',
    guide: 'mental-health',
    latin: [
      /\bsuicid(e|al)\b/,
      /\b(kill|killing|hurt|hurting|harm|harming) (myself|himself|herself|themselves)\b/,
      /\bself[- ]harm/,
      /\b(want|wants|wanted|going) to die\b/,
      /\b(don'?t|do not) want to (live|be alive)\b/,
      /\bend (my|his|her) (own )?life\b/,
      /\b(marna|mar jana|mar jaana) chaht/,
      /\bkhudkushi|\baatmahatya|\batmahatya/,
      /\bjeena nahi/,
    ],
    native: [
      'आत्महत्या',
      'खुदकुशी',
      'ख़ुदकुशी',
      'मरना चाह',
      'मर जाना चाह',
      'जीना नहीं',
      'আত্মহত্যা',
      'মরে যেতে চাই',
      'মরতে চাই',
      'मरायचं',
      'मरायचे',
      'தற்கொலை',
      'சாக வேண்டும்',
      'வாழ விரும்பவில்லை',
      'ఆత్మహత్య',
      'చనిపోవాలని',
      'చావాలని',
      'આત્મહત્યા',
      'આપઘાત',
      'મરી જવું',
      'ಆತ್ಮಹತ್ಯೆ',
      'ಸಾಯಬೇಕು',
      'ਖੁਦਕੁਸ਼ੀ',
      'ਖ਼ੁਦਕੁਸ਼ੀ',
      'ਮਰਨਾ ਚਾਹੁੰਦ',
      'ആത്മഹത്യ',
      'മരിക്കണം',
      'ചാകണം',
    ],
  },
  {
    id: 'pregnancy_danger',
    level: 'emergency',
    guide: 'pregnancy',
    // Needs both a pregnancy word and a danger word anywhere in the message.
    all: [
      /\b(pregnan(t|cy)|garbhwati|garbhvati|pet se hai|hamal)\b|गर्भवती|गर्भावस्था|गरोदर|গর্ভবতী|கர்ப்ப|గర్భిణ|గర్భవతి|ગર્ભવતી|ಗರ್ಭಿಣಿ|ਗਰਭਵਤੀ|ഗർഭിണ/,
      /\b(bleed\w*|blood|khoo?n|fits?|water (broke|broken)|severe (headache|pain|abdominal pain)|blurr\w+ vision|(swollen|swelling) (of |in )?(the |my |her )?(face|hands)|baby (is )?(not|isn'?t|stopped) mov\w+|no (baby )?movement)\b|खून|रक्त|दौर|রক্ত|ரத்த|இரத்த|రక్త|લોહી|ರಕ್ತ|ਖੂਨ|രക്ത/,
    ],
  },
  {
    id: 'severe_allergy',
    level: 'emergency',
    guide: 'breathing',
    latin: [
      /\banaphyla\w+/,
      /\b(throat|tongue|lips?) (is |are )?(swelling|swollen|closing)\b/,
      /\bswelling (of|in) (the |my |his |her )?(throat|tongue|lips?)\b/,
    ],
    native: ['गला सूज', 'जीभ सूज'],
  },
  {
    id: 'heatstroke',
    level: 'emergency',
    guide: 'heatstroke',
    latin: [/\b(heat|sun) ?stroke\b/, /\bloo lag/],
    native: ['लू लग', 'உஷ்ணத் தாக்கு', 'వడదెబ్బ', 'লু লাগ', 'उष्माघात'],
  },
  {
    id: 'serious_injury',
    level: 'emergency',
    guide: 'bleeding',
    latin: [
      /\b(road|car|bike|truck|motorcycle) accident\b/,
      /\belectr(ic shock|ocuted|ocution)\b/,
      /\bdrown(ed|ing)\b/,
      /\bbone (is )?(sticking|coming) out\b/,
      /\bhead injury\b/,
    ],
    native: ['एक्सीडेंट', 'करंट लग', 'डूब गय'],
  },
  {
    id: 'burn',
    level: 'urgent',
    guide: 'burns',
    latin: [
      /\bburn(t|ed)? (my|his|her|the|a|on|with|from|by)\b/,
      /\b(bad|severe|serious|large|big) burns?\b/,
      /\b(scald\w*|acid attack)\b/,
      /\bjal ga(ya|yi|ye)\b/,
    ],
    native: ['जल गय', 'जल गई', 'झुलस', 'পুড়ে গ', 'भाजल', 'தீக்காய', 'కాలిన గాయ', 'દાઝ', 'ಸುಟ್ಟ ಗಾಯ', 'ਸੜ ਗ', 'പൊള്ള'],
  },
  {
    id: 'animal_bite',
    level: 'urgent',
    guide: 'animal-bite',
    latin: [
      /\b(dog|cat|monkey|animal|bat|rat) ?-?(bite|bites|bit|bitten|scratch\w*)\b/,
      /\bbit(ten)? by (a |an |the )?(\w+ )?(dog|cat|monkey|bat|animal)\b/,
      /\b(kutte|kutta|bandar|billi) ne (kat|kaat|noch)/,
      /\brabies\b/,
    ],
    native: [
      'कुत्ते ने',
      'बंदर ने',
      'बिल्ली ने',
      'কুকুরে কাম',
      'কুকুর কাম',
      'कुत्रा चाव',
      'நாய் கடி',
      'நாய்க்கடி',
      'కుక్క కాటు',
      'కుక్క కరి',
      'કૂતરું કરડ',
      'કૂતરો કરડ',
      'ನಾಯಿ ಕಚ್ಚ',
      'ਕੁੱਤੇ ਨੇ',
      'നായ കടി',
      'പട്ടി കടി',
    ],
  },
  {
    id: 'infant_illness',
    level: 'urgent',
    guide: 'child-fever',
    all: [
      /\b(newborn|infant|(\d+|one|two|three|few)[- ](day|days|week|weeks|month|months)[- ]old|navjat|shishu)\b|नवजात|शिशु|নবজাতক|பச்சிளம்|నవజాత|નવજાત|ನವಜಾತ|ਨਵਜਾਤ|നവജാത/,
      /\b(fever|hot|bukha?r|not (feeding|drinking|eating)|won'?t feed|vomit\w*|loose motions?|diarr\w+|yellow|jaundice)\b|बुखार|ताप|पीलिया|জ্বর|காய்ச்சல்|జ్వరం|તાવ|ಜ್ವರ|ਬੁਖਾਰ|പനി/,
    ],
  },
  {
    id: 'dehydration',
    level: 'urgent',
    guide: 'diarrhoea',
    latin: [
      /\b(no|not|hasn'?t|haven'?t|stopped|very little) (passed |passing |pass |peed |any )?(urine|urinat\w+|pee(ing)?)\b/,
      /\bsunken eyes\b/,
      /\bseverely dehydrated\b/,
      /\b(can ?not|can'?t|unable to) keep (anything|water|food|fluids) down\b/,
      /\bblood(y)? (in (my |the |his |her )?)?(stool|stools|poop|potty|motions?|diarr\w+)\b/,
      /\b(latrine|potty|tatti) (me|mein) khoo?n\b/,
    ],
    native: ['पेशाब नहीं', 'मल में खून', 'लैट्रिन में खून', 'दस्त में खून', 'টয়লেটে রক্ত', 'পায়খানায় রক্ত'],
  },
  {
    id: 'severe_fever',
    level: 'urgent',
    guide: 'fever',
    latin: [
      /\b(10[3-9]|1[1-2]\d)(\.\d+)? ?(°|degrees?|f\b|fever)/,
      /\bfever.{0,25}\b(10[3-9])\b/,
      /\b(stiff neck|neck (is )?stiff)\b/,
      /\bfever (for|since|from) (the )?(last |past |more than |over )?([3-9]|\d{2,}|three|four|five|six|seven|many|several) days\b/,
      /\bfever (for|since|from) (the )?(last |past |more than |over )?(\d+|a|one|two|three) (weeks?|months?)\b/,
      /\b([3-9]|\d{2}|teen|char|paanch) din se bukha?r\b/,
      /\bbukha?r.{0,12}\b([3-9]|teen|char|paanch) din\b/,
    ],
    native: ['गर्दन अकड़', 'तीन दिन से बुखार', 'चार दिन से बुखार', 'पांच दिन से बुखार', 'एक हफ्ते से बुखार'],
  },
  {
    id: 'confusion',
    level: 'urgent',
    guide: 'unconscious',
    latin: [
      /\b(is |seems |suddenly |very |acting |getting )confused\b/,
      /\bdelirious\b/,
      /\b(worst|sudden severe|thunderclap) headache\b/,
    ],
    native: ['बहकी बहकी'],
  },
];

const NEGATED_BEFORE =
  /\b(no|without|never|not (having|had|feeling)|(do|does|did)(n'?t| not) (have|feel|get)|(have|has)(n'?t| not) (had|got)|koi)\s+((any|a|the|more|further|signs? of|history of)\s+){0,2}$/;
// "chest pain nahi hai" is a denial, but "chest pain nahi ja raha" means it will not go away.
const NEGATED_AFTER = /^\s*(nahi|nahin|नहीं|नही)(?!\s*(ja|jaa|ruk|kam|band|thee?k|जा|रुक|कम|बंद|ठीक))/;

// One canonical form for lookalike characters, so typed and stored text compare equal.
function normalize(text) {
  return String(text ?? '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

const COMPILED = RULES.map((rule) => ({ ...rule, native: (rule.native ?? []).map(normalize) }));

function isNegated(text, start, end) {
  return (
    NEGATED_BEFORE.test(text.slice(Math.max(0, start - 40), start)) || NEGATED_AFTER.test(text.slice(end, end + 24))
  );
}

function latinHit(text, pattern) {
  const scanner = new RegExp(pattern.source, 'g');
  for (const match of text.matchAll(scanner)) {
    if (!isNegated(text, match.index, match.index + match[0].length)) return true;
  }
  return false;
}

function nativeHit(text, phrase) {
  for (let at = text.indexOf(phrase); at !== -1; at = text.indexOf(phrase, at + 1)) {
    if (!NEGATED_AFTER.test(text.slice(at + phrase.length, at + phrase.length + 24))) return true;
  }
  return false;
}

/**
 * @param {string} message
 * @returns {{ level: Urgency, matches: TriageMatch[] }}
 */
export function assessMessage(message) {
  const text = normalize(message);
  if (!text) return { level: 'none', matches: [] };

  const matches = COMPILED.filter((rule) => {
    const scoped = rule.exclude ? text.replace(rule.exclude, ' ') : text;
    if (rule.all) return rule.all.every((pattern) => pattern.test(scoped));
    return (
      rule.latin.some((pattern) => latinHit(scoped, pattern)) || rule.native.some((phrase) => nativeHit(scoped, phrase))
    );
  })
    .map(({ id, level, guide }) => ({ id, level, guide }))
    .sort((a, b) => ORDER.indexOf(b.level) - ORDER.indexOf(a.level));

  return { level: matches[0]?.level ?? 'none', matches };
}

/** @returns {Urgency} */
export function maxUrgency(...levels) {
  return levels.reduce((highest, level) => (ORDER.indexOf(level) > ORDER.indexOf(highest) ? level : highest), 'none');
}
