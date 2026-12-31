// The official topic lists, each topic with the lessons that teach it.
// subject: the name used in the question bank (backend/app/Services/Study/QuestionMaker.php).
// After a change here or in data/learn run scripts/export-syllabus.mjs and scripts/make-notes-pdf.mjs.
const maths = (...topics) => ({ subject: 'Numerical Ability', topics })
const reasoning = (...topics) => ({ subject: 'Logical Reasoning', topics })

export const EXAMS = [
  {
    id: 'punjab-police', icon: '👮', title: ['Punjab Police Constable', 'पंजाब पुलिस कांस्टेबल', 'ਪੰਜਾਬ ਪੁਲਿਸ ਕਾਂਸਟੇਬਲ'],
    about: ['The full written exam syllabus, from the start to exam level.', 'लिखित परीक्षा का पूरा सिलेबस, शुरू से परीक्षा स्तर तक।', 'ਲਿਖਤੀ ਪ੍ਰੀਖਿਆ ਦਾ ਪੂਰਾ ਸਿਲੇਬਸ, ਸ਼ੁਰੂ ਤੋਂ ਪ੍ਰੀਖਿਆ ਪੱਧਰ ਤੱਕ।'],
    papers: [
      { name: ['Paper 1', 'पेपर 1', 'ਪੇਪਰ 1'], minutes: 120, parts: [
        [['General awareness', 'सामान्य जागरूकता', 'ਆਮ ਜਾਣਕਾਰੀ'], 35], [['Quantitative aptitude and numerical skills', 'गणित और संख्यात्मक कौशल', 'ਗਣਿਤ ਅਤੇ ਸੰਖਿਆਤਮਕ ਹੁਨਰ'], 20],
        [['Mental ability and logical reasoning', 'मानसिक योग्यता और तर्क', 'ਮਾਨਸਿਕ ਯੋਗਤਾ ਅਤੇ ਤਰਕ'], 20], [['English language', 'अंग्रेज़ी भाषा', 'ਅੰਗਰੇਜ਼ੀ ਭਾਸ਼ਾ'], 10],
        [['Punjabi language', 'पंजाबी भाषा', 'ਪੰਜਾਬੀ ਭਾਸ਼ਾ'], 10], [['Digital literacy', 'डिजिटल साक्षरता', 'ਡਿਜੀਟਲ ਸਾਖਰਤਾ'], 5],
      ] },
      { name: ['Paper 2 (qualifying)', 'पेपर 2 (क्वालीफाइंग)', 'ਪੇਪਰ 2 (ਕੁਆਲੀਫਾਇੰਗ)'], minutes: 60, parts: [[['Punjabi, Class 10 level. 50% is needed to pass.', 'पंजाबी, कक्षा 10 स्तर। पास होने के लिए 50% चाहिए।', 'ਪੰਜਾਬੀ, ਜਮਾਤ 10 ਪੱਧਰ। ਪਾਸ ਹੋਣ ਲਈ 50% ਚਾਹੀਦੇ ਹਨ।'], 50]] },
    ],
    marking: ['1 mark for each right answer. No marks are cut for a wrong answer.', 'हर सही उत्तर पर 1 अंक। गलत उत्तर पर कोई अंक नहीं कटता।', 'ਹਰ ਸਹੀ ਉੱਤਰ ਤੇ 1 ਅੰਕ। ਗਲਤ ਉੱਤਰ ਤੇ ਕੋਈ ਅੰਕ ਨਹੀਂ ਕੱਟਦਾ।'],
    source: 'https://www.punjabpolice.gov.in',
    note: ['From the Punjab Police notice Advt. 02 of 2023. The 2026 recruitment was reported with the same pattern. Always read the newest notice before you apply.', 'पंजाब पुलिस के विज्ञापन 02/2023 से। 2026 की भर्ती में भी यही पैटर्न बताया गया। आवेदन से पहले नया नोटिस ज़रूर पढ़ें।', 'ਪੰਜਾਬ ਪੁਲਿਸ ਦੇ ਇਸ਼ਤਿਹਾਰ 02/2023 ਤੋਂ। 2026 ਦੀ ਭਰਤੀ ਵਿੱਚ ਵੀ ਇਹੀ ਪੈਟਰਨ ਦੱਸਿਆ ਗਿਆ। ਅਪਲਾਈ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਨਵਾਂ ਨੋਟਿਸ ਜ਼ਰੂਰ ਪੜ੍ਹੋ।'],
    sections: [
      { title: ['Constitution, science and current affairs', 'संविधान, विज्ञान और करंट अफेयर्स', 'ਸੰਵਿਧਾਨ, ਵਿਗਿਆਨ ਅਤੇ ਕਰੰਟ ਅਫੇਅਰਜ਼'], subject: 'General Knowledge', topics: [
        [['Constitution and its features', 'संविधान और उसकी विशेषताएँ', 'ਸੰਵਿਧਾਨ ਅਤੇ ਉਸ ਦੀਆਂ ਵਿਸ਼ੇਸ਼ਤਾਵਾਂ'], 'polity/making', 'polity/rights'],
        [['Central and state legislature and executive', 'केंद्र और राज्य की विधायिका और कार्यपालिका', 'ਕੇਂਦਰ ਅਤੇ ਰਾਜ ਦੀ ਵਿਧਾਨਪਾਲਿਕਾ ਅਤੇ ਕਾਰਜਪਾਲਿਕਾ'], 'polity/parliament'],
        [['Local government institutions', 'स्थानीय सरकारी संस्थाएँ', 'ਸਥਾਨਕ ਸਰਕਾਰੀ ਸੰਸਥਾਵਾਂ'], 'polity/states'],
        [['Judicial institutions', 'न्यायिक संस्थाएँ', 'ਨਿਆਂਇਕ ਸੰਸਥਾਵਾਂ'], 'polity/courts'],
        [['Basics of science and technology', 'विज्ञान और प्रौद्योगिकी की बुनियाद', 'ਵਿਗਿਆਨ ਅਤੇ ਤਕਨਾਲੋਜੀ ਦੀ ਬੁਨਿਆਦ'], 'science/motion', 'science/light', 'science/chemistry', 'vitamins-science/vitamins', 'vitamins-science/diseases', 'vitamins-science/body', 'vitamins-science/cell', 'vitamins-science/daily-science', 'general-awareness/space'],
        [['Current affairs', 'करंट अफेयर्स', 'ਕਰੰਟ ਅਫੇਅਰਜ਼'], '/current-affairs'],
      ] },
      { title: ['Punjab: history, geography, culture, economy', 'पंजाब: इतिहास, भूगोल, संस्कृति, अर्थव्यवस्था', 'ਪੰਜਾਬ: ਇਤਿਹਾਸ, ਭੂਗੋਲ, ਸੱਭਿਆਚਾਰ, ਅਰਥਚਾਰਾ'], subject: 'Punjab History and Culture', topics: [
        [['History of Punjab', 'पंजाब का इतिहास', 'ਪੰਜਾਬ ਦਾ ਇਤਿਹਾਸ'], 'punjab/gurus', 'punjab/empire', 'punjab/heroes'],
        [['Geography of Punjab', 'पंजाब का भूगोल', 'ਪੰਜਾਬ ਦਾ ਭੂਗੋਲ'], 'punjab/land'],
        [['Culture of Punjab', 'पंजाब की संस्कृति', 'ਪੰਜਾਬ ਦਾ ਸੱਭਿਆਚਾਰ'], 'punjab/culture', 'punjab/festivals'],
        [['Economy of Punjab', 'पंजाब की अर्थव्यवस्था', 'ਪੰਜਾਬ ਦਾ ਅਰਥਚਾਰਾ'], 'punjab/economy'],
      ] },
      { title: ['Quantitative aptitude', 'गणित', 'ਗਣਿਤ'], ...maths(
        [['Simplification, decimals and fractions', 'सरलीकरण, दशमलव और भिन्न', 'ਸਰਲੀਕਰਨ, ਦਸ਼ਮਲਵ ਅਤੇ ਭਿੰਨ'], 'maths-tricks/multiply', 'maths-tricks/squares', 'maths-syllabus/fractions'],
        [['Average, ratio and proportion', 'औसत, अनुपात और समानुपात', 'ਔਸਤ, ਅਨੁਪਾਤ ਅਤੇ ਸਮਾਨੁਪਾਤ'], 'maths-tricks/ratio-average'],
        [['Percentages', 'प्रतिशत', 'ਪ੍ਰਤੀਸ਼ਤ'], 'maths-tricks/percentage'],
        [['Profit and loss', 'लाभ और हानि', 'ਲਾਭ ਅਤੇ ਹਾਨੀ'], 'maths-tricks/profit'],
        [['Simple interest', 'साधारण ब्याज', 'ਸਾਧਾਰਨ ਵਿਆਜ'], 'maths-tricks/interest'],
        [['Time and work', 'समय और कार्य', 'ਸਮਾਂ ਅਤੇ ਕੰਮ'], 'maths-tricks/time-work'],
        [['Bar graphs and line graphs', 'दंड और रेखा आलेख', 'ਬਾਰ ਅਤੇ ਲਾਈਨ ਗ੍ਰਾਫ਼'], 'maths-syllabus/data'],
      ) },
      { title: ['Mental ability and reasoning', 'मानसिक योग्यता और रीज़निंग', 'ਮਾਨਸਿਕ ਯੋਗਤਾ ਅਤੇ ਰੀਜ਼ਨਿੰਗ'], ...reasoning(
        [['Number and letter series, sequencing', 'संख्या और अक्षर श्रेणी, क्रम', 'ਸੰਖਿਆ ਅਤੇ ਅੱਖਰ ਲੜੀ, ਕ੍ਰਮ'], 'reasoning/series', 'reasoning-syllabus/analogy'],
        [['Statements and conclusions', 'कथन और निष्कर्ष', 'ਕਥਨ ਅਤੇ ਸਿੱਟਾ'], 'reasoning-syllabus/statements', 'reasoning/syllogism'],
        [['Pattern completion', 'पैटर्न पूरा करना', 'ਪੈਟਰਨ ਪੂਰਾ ਕਰਨਾ'], 'reasoning-syllabus/operations'],
        [['Order and ranking', 'क्रम और रैंकिंग', 'ਕ੍ਰਮ ਅਤੇ ਰੈਂਕਿੰਗ'], 'reasoning-syllabus/ranking'],
        [['Direction and distances', 'दिशा और दूरी', 'ਦਿਸ਼ਾ ਅਤੇ ਦੂਰੀ'], 'reasoning/direction'],
        [['Relationship problems', 'रिश्तों के प्रश्न', 'ਰਿਸ਼ਤਿਆਂ ਦੇ ਪ੍ਰਸ਼ਨ'], 'reasoning/blood'],
      ) },
      { title: ['English language', 'अंग्रेज़ी भाषा', 'ਅੰਗਰੇਜ਼ੀ ਭਾਸ਼ਾ'], subject: 'English', topics: [
        [['Reading comprehension', 'गद्यांश', 'ਪੈਰਾ'], 'english-exam/reading'],
        [['Punjabi to English translation', 'पंजाबी से अंग्रेज़ी अनुवाद', 'ਪੰਜਾਬੀ ਤੋਂ ਅੰਗਰੇਜ਼ੀ ਅਨੁਵਾਦ'], 'english-exam/translate'],
        [['Sentence rearrangement and correction', 'वाक्य क्रम और सुधार', 'ਵਾਕ ਕ੍ਰਮ ਅਤੇ ਸੁਧਾਰ'], 'english-exam/order'],
        [['Error spotting and fill in the blanks', 'गलती पहचानना और रिक्त स्थान', 'ਗਲਤੀ ਪਛਾਣਨਾ ਅਤੇ ਖਾਲੀ ਥਾਂ'], 'english/tenses', 'english/agreement', 'english/articles-prepositions'],
        [['Spelling and vocabulary', 'वर्तनी और शब्दावली', 'ਸਪੈਲਿੰਗ ਅਤੇ ਸ਼ਬਦਾਵਲੀ'], 'english-exam/vocabulary'],
      ] },
      { title: ['Punjabi language, for both papers', 'पंजाबी भाषा, दोनों पेपर के लिए', 'ਪੰਜਾਬੀ ਭਾਸ਼ਾ, ਦੋਵੇਂ ਪੇਪਰਾਂ ਲਈ'], subject: 'Punjabi', topics: [
        [['Correct and incorrect words', 'शुद्ध-अशुद्ध', 'ਸ਼ੁੱਧ-ਅਸ਼ੁੱਧ'], 'punjabi-language/spelling'],
        [['Synonyms and antonyms', 'समानार्थक और विरोधी शब्द', 'ਸਮਾਨਾਰਥਕ ਅਤੇ ਵਿਰੋਧੀ ਸ਼ਬਦ'], 'punjabi-language/words'],
        [['Proverbs and idioms', 'अखाण और मुहावरे', 'ਅਖਾਣ ਅਤੇ ਮੁਹਾਵਰੇ'], 'punjabi-language/idioms'],
        [['One word for many', 'बहुत शब्दों की जगह एक शब्द', 'ਬਹੁਤੇ ਸ਼ਬਦਾਂ ਦੀ ਥਾਂ ਇੱਕ ਸ਼ਬਦ'], 'punjabi-language/one-word'],
        [['English to Punjabi translation and unseen passage', 'अंग्रेज़ी से पंजाबी अनुवाद और अपठित गद्यांश', 'ਅੰਗਰੇਜ਼ੀ ਤੋਂ ਪੰਜਾਬੀ ਅਨੁਵਾਦ ਅਤੇ ਅਣਡਿੱਠਾ ਪੈਰਾ'], 'punjabi-language/passage'],
      ] },
      { title: ['Digital literacy', 'डिजिटल साक्षरता', 'ਡਿਜੀਟਲ ਸਾਖਰਤਾ'], subject: 'Computer (ICT)', topics: [
        [['Fundamentals of computers', 'कंप्यूटर की बुनियाद', 'ਕੰਪਿਊਟਰ ਦੀ ਬੁਨਿਆਦ'], 'computer/basics'],
        [['MS Office (Word, PowerPoint)', 'MS Office (Word, PowerPoint)', 'MS Office (Word, PowerPoint)'], 'computer/office'],
        [['Internet, web search and email', 'इंटरनेट, वेब खोज और ईमेल', 'ਇੰਟਰਨੈੱਟ, ਵੈੱਬ ਖੋਜ ਅਤੇ ਈਮੇਲ'], 'computer/internet'],
        [['Mobile phones', 'मोबाइल फ़ोन', 'ਮੋਬਾਈਲ ਫ਼ੋਨ'], 'computer/mobile'],
      ] },
    ],
  },
  {
    id: 'railway-ntpc', icon: '🚆', title: ['Railway NTPC', 'रेलवे NTPC', 'ਰੇਲਵੇ NTPC'],
    about: ['CBT 1 and CBT 2, for Graduate and Undergraduate posts.', 'CBT 1 और CBT 2, ग्रेजुएट और अंडरग्रेजुएट पदों के लिए।', 'CBT 1 ਅਤੇ CBT 2, ਗ੍ਰੈਜੂਏਟ ਅਤੇ ਅੰਡਰਗ੍ਰੈਜੂਏਟ ਅਹੁਦਿਆਂ ਲਈ।'],
    papers: [
      { name: 'CBT 1', minutes: 90, parts: [[['General awareness', 'सामान्य जागरूकता', 'ਆਮ ਜਾਣਕਾਰੀ'], 40], [['Mathematics', 'गणित', 'ਗਣਿਤ'], 30], [['General intelligence and reasoning', 'सामान्य बुद्धि और तर्क', 'ਆਮ ਬੁੱਧੀ ਅਤੇ ਤਰਕ'], 30]] },
      { name: 'CBT 2', minutes: 90, parts: [[['General awareness', 'सामान्य जागरूकता', 'ਆਮ ਜਾਣਕਾਰੀ'], 50], [['Mathematics', 'गणित', 'ਗਣਿਤ'], 35], [['General intelligence and reasoning', 'सामान्य बुद्धि और तर्क', 'ਆਮ ਬੁੱਧੀ ਅਤੇ ਤਰਕ'], 35]] },
    ],
    marking: ['1 mark for each right answer. One third of a mark is cut for each wrong answer.', 'हर सही उत्तर पर 1 अंक। हर गलत उत्तर पर एक तिहाई अंक कटता है।', 'ਹਰ ਸਹੀ ਉੱਤਰ ਤੇ 1 ਅੰਕ। ਹਰ ਗਲਤ ਉੱਤਰ ਤੇ ਇੱਕ ਤਿਹਾਈ ਅੰਕ ਕੱਟਦਾ ਹੈ।'],
    source: 'https://rrb.indianrailways.gov.in',
    note: ['As published for CEN 06/2026 and 07/2026. Always read the notice on the Railway site before you apply.', 'CEN 06/2026 और 07/2026 के लिए छपे पैटर्न के अनुसार। आवेदन से पहले रेलवे साइट पर नोटिस ज़रूर पढ़ें।', 'CEN 06/2026 ਅਤੇ 07/2026 ਲਈ ਛਪੇ ਪੈਟਰਨ ਅਨੁਸਾਰ। ਅਪਲਾਈ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਰੇਲਵੇ ਸਾਈਟ ਤੇ ਨੋਟਿਸ ਜ਼ਰੂਰ ਪੜ੍ਹੋ।'],
    sections: [
      { title: ['Mathematics', 'गणित', 'ਗਣਿਤ'], ...maths(
        [['Number system', 'संख्या पद्धति', 'ਸੰਖਿਆ ਪ੍ਰਣਾਲੀ'], 'maths-syllabus/numbers', 'maths-tricks/multiply', 'maths-tricks/squares'],
        [['Decimals and fractions', 'दशमलव और भिन्न', 'ਦਸ਼ਮਲਵ ਅਤੇ ਭਿੰਨ'], 'maths-syllabus/fractions'],
        [['LCM and HCF', 'LCM और HCF', 'LCM ਅਤੇ HCF'], 'maths-syllabus/lcm-hcf'],
        [['Ratio and proportion', 'अनुपात और समानुपात', 'ਅਨੁਪਾਤ ਅਤੇ ਸਮਾਨੁਪਾਤ'], 'maths-tricks/ratio-average'],
        [['Percentage', 'प्रतिशत', 'ਪ੍ਰਤੀਸ਼ਤ'], 'maths-tricks/percentage'],
        [['Mensuration', 'क्षेत्रमिति', 'ਖੇਤਰਮਿਤੀ'], 'maths-syllabus/mensuration'],
        [['Time and work', 'समय और कार्य', 'ਸਮਾਂ ਅਤੇ ਕੰਮ'], 'maths-tricks/time-work'],
        [['Time and distance', 'समय और दूरी', 'ਸਮਾਂ ਅਤੇ ਦੂਰੀ'], 'maths-tricks/speed'],
        [['Simple and compound interest', 'साधारण और चक्रवृद्धि ब्याज', 'ਸਾਧਾਰਨ ਅਤੇ ਮਿਸ਼ਰਤ ਵਿਆਜ'], 'maths-tricks/interest'],
        [['Profit and loss', 'लाभ और हानि', 'ਲਾਭ ਅਤੇ ਹਾਨੀ'], 'maths-tricks/profit'],
        [['Elementary algebra', 'प्रारंभिक बीजगणित', 'ਮੁੱਢਲਾ ਬੀਜਗਣਿਤ'], 'maths-syllabus/algebra'],
        [['Geometry and trigonometry', 'ज्यामिति और त्रिकोणमिति', 'ਜਿਓਮੈਟਰੀ ਅਤੇ ਤਿਕੋਣਮਿਤੀ'], 'maths-syllabus/geometry', 'maths-syllabus/trigonometry'],
        [['Elementary statistics', 'प्रारंभिक सांख्यिकी', 'ਮੁੱਢਲਾ ਅੰਕੜਾ ਵਿਗਿਆਨ'], 'maths-syllabus/data'],
      ) },
      { title: ['General intelligence and reasoning', 'सामान्य बुद्धि और तर्क', 'ਆਮ ਬੁੱਧੀ ਅਤੇ ਤਰਕ'], ...reasoning(
        [['Number and alphabet series', 'संख्या और अक्षर श्रेणी', 'ਸੰਖਿਆ ਅਤੇ ਅੱਖਰ ਲੜੀ'], 'reasoning/series'],
        [['Coding and decoding', 'कोडिंग और डिकोडिंग', 'ਕੋਡਿੰਗ ਅਤੇ ਡੀਕੋਡਿੰਗ'], 'reasoning/coding'],
        [['Analogies, similarities, differences, jumbling', 'सादृश्य, समानता, अंतर, शब्द क्रम', 'ਸਮਾਨਤਾ, ਫ਼ਰਕ, ਸ਼ਬਦ ਕ੍ਰਮ'], 'reasoning-syllabus/analogy'],
        [['Relationships', 'रिश्ते', 'ਰਿਸ਼ਤੇ'], 'reasoning/blood'],
        [['Syllogism', 'न्याय निगमन', 'ਸਿਲੋਜਿਜ਼ਮ'], 'reasoning/syllogism'],
        [['Venn diagrams', 'वेन आरेख', 'ਵੈਨ ਚਿੱਤਰ'], 'reasoning-syllabus/venn'],
        [['Statement-conclusion, courses of action, decision making', 'कथन-निष्कर्ष, कार्यवाही, निर्णय', 'ਕਥਨ-ਸਿੱਟਾ, ਕਾਰਵਾਈ, ਫ਼ੈਸਲਾ'], 'reasoning-syllabus/statements'],
        [['Puzzles, data sufficiency, analytical reasoning', 'पहेली, आँकड़ों की पर्याप्तता, विश्लेषण', 'ਬੁਝਾਰਤ, ਅੰਕੜਿਆਂ ਦੀ ਕਾਫ਼ੀਅਤ, ਵਿਸ਼ਲੇਸ਼ਣ'], 'reasoning-syllabus/puzzles', 'reasoning-syllabus/ranking'],
        [['Mathematical operations, maps, graphs', 'गणितीय संक्रियाएँ, नक्शा, ग्राफ', 'ਗਣਿਤਿਕ ਕਿਰਿਆਵਾਂ, ਨਕਸ਼ਾ, ਗ੍ਰਾਫ਼'], 'reasoning-syllabus/operations', 'reasoning/direction'],
      ) },
      { title: ['General awareness', 'सामान्य जागरूकता', 'ਆਮ ਜਾਣਕਾਰੀ'], subject: 'General Knowledge', topics: [
        [['Current events', 'ताज़ा घटनाएँ', 'ਤਾਜ਼ਾ ਘਟਨਾਵਾਂ'], '/updates'],
        [['History of India and freedom struggle', 'भारत का इतिहास और स्वतंत्रता संग्राम', 'ਭਾਰਤ ਦਾ ਇਤਿਹਾਸ ਅਤੇ ਆਜ਼ਾਦੀ ਸੰਗਰਾਮ'], 'indian-history/harappa', 'indian-history/vedic-buddha', 'indian-history/maurya-gupta', 'indian-history/sultanate', 'indian-history/mughals', 'indian-history/british-1857', 'indian-history/freedom'],
        [['Geography of India and the world', 'भारत और विश्व का भूगोल', 'ਭਾਰਤ ਅਤੇ ਸੰਸਾਰ ਦਾ ਭੂਗੋਲ'], 'geography/india-land', 'geography/rivers', 'geography/world'],
        [['Indian polity and governance', 'भारतीय राजव्यवस्था और शासन', 'ਭਾਰਤੀ ਰਾਜ ਪ੍ਰਬੰਧ'], 'polity/making', 'polity/rights', 'polity/parliament', 'polity/states', 'polity/courts'],
        [['General science and life science (Class 10)', 'सामान्य विज्ञान और जीव विज्ञान (कक्षा 10)', 'ਆਮ ਵਿਗਿਆਨ ਅਤੇ ਜੀਵ ਵਿਗਿਆਨ (ਜਮਾਤ 10)'], 'science/motion', 'science/light', 'science/chemistry', 'vitamins-science/vitamins', 'vitamins-science/diseases', 'vitamins-science/body', 'vitamins-science/cell', 'vitamins-science/daily-science'],
        [['Space and nuclear programme', 'अंतरिक्ष और परमाणु कार्यक्रम', 'ਪੁਲਾੜ ਅਤੇ ਪਰਮਾਣੂ ਪ੍ਰੋਗਰਾਮ'], 'general-awareness/space'],
        [['Economy and government programmes', 'अर्थव्यवस्था और सरकारी कार्यक्रम', 'ਅਰਥਚਾਰਾ ਅਤੇ ਸਰਕਾਰੀ ਪ੍ਰੋਗਰਾਮ'], 'general-awareness/economy'],
        [['Transport systems', 'परिवहन प्रणाली', 'ਆਵਾਜਾਈ ਪ੍ਰਣਾਲੀ'], 'general-awareness/transport'],
        [['UN and world organisations', 'संयुक्त राष्ट्र और विश्व संगठन', 'ਸੰਯੁਕਤ ਰਾਸ਼ਟਰ ਅਤੇ ਵਿਸ਼ਵ ਸੰਗਠਨ'], 'general-awareness/world-bodies'],
        [['Art, culture, literature and monuments', 'कला, संस्कृति, साहित्य और स्मारक', 'ਕਲਾ, ਸੱਭਿਆਚਾਰ, ਸਾਹਿਤ ਅਤੇ ਇਮਾਰਤਾਂ'], 'general-awareness/culture'],
        [['Games and sports', 'खेल-कूद', 'ਖੇਡਾਂ'], 'general-awareness/sports'],
        [['Environment, flora and fauna', 'पर्यावरण, वनस्पति और जीव', 'ਵਾਤਾਵਰਨ, ਬਨਸਪਤੀ ਅਤੇ ਜੀਵ'], 'general-awareness/environment'],
        [['Famous people, abbreviations, public organisations', 'प्रसिद्ध व्यक्ति, संक्षिप्त रूप, सरकारी संस्थाएँ', 'ਮਸ਼ਹੂਰ ਲੋਕ, ਸੰਖੇਪ ਰੂਪ, ਸਰਕਾਰੀ ਸੰਸਥਾਵਾਂ'], 'general-awareness/people'],
      ] },
      { title: ['Computers (part of general awareness)', 'कंप्यूटर (सामान्य जागरूकता का हिस्सा)', 'ਕੰਪਿਊਟਰ (ਆਮ ਜਾਣਕਾਰੀ ਦਾ ਹਿੱਸਾ)'], subject: 'Computer (ICT)', topics: [
        [['Basics of computers', 'कंप्यूटर की बुनियाद', 'ਕੰਪਿਊਟਰ ਦੀ ਬੁਨਿਆਦ'], 'computer/basics'],
        [['Computer applications', 'कंप्यूटर के उपयोग', 'ਕੰਪਿਊਟਰ ਦੀ ਵਰਤੋਂ'], 'computer/office', 'computer/internet', 'computer/mobile'],
      ] },
    ],
  },
]

/** Lesson keys ("course/lesson") of one section, each once. */
export const sectionLessons = (section) => [...new Set(section.topics.flatMap(([, ...keys]) => keys.filter((k) => !k.startsWith('/'))))]
