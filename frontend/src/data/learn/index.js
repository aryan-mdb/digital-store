// Course names for lists. Lessons load only when a course is opened.
export const COURSES = [
  { id: 'maths-tricks', icon: '🧮', count: 8, title: ['Maths tricks', 'गणित की ट्रिक्स', 'ਗਣਿਤ ਦੀਆਂ ਟ੍ਰਿਕਸ'], load: () => import('./maths') },
  { id: 'indian-history', icon: '🏛️', count: 7, title: ['Indian history', 'भारत का इतिहास', 'ਭਾਰਤ ਦਾ ਇਤਿਹਾਸ'], load: () => import('./history') },
  { id: 'punjab', icon: '🌾', count: 7, title: ['All about Punjab', 'पंजाब: सब कुछ', 'ਪੰਜਾਬ: ਸਭ ਕੁਝ'], load: () => import('./punjab') },
  { id: 'vitamins-science', icon: '🥕', count: 5, title: ['Vitamins, body and science', 'विटामिन, शरीर और विज्ञान', 'ਵਿਟਾਮਿਨ, ਸਰੀਰ ਅਤੇ ਵਿਗਿਆਨ'], load: () => import('./health') },
  { id: 'reasoning', icon: '🧩', count: 5, title: ['Reasoning', 'रीज़निंग', 'ਰੀਜ਼ਨਿੰਗ'], load: () => import('./reasoning') },
  { id: 'polity', icon: '⚖️', count: 5, title: ['Constitution of India', 'भारत का संविधान', 'ਭਾਰਤ ਦਾ ਸੰਵਿਧਾਨ'], load: () => import('./polity') },
  { id: 'english', icon: '🔤', count: 3, title: ['English grammar', 'अंग्रेज़ी ग्रामर', 'ਅੰਗਰੇਜ਼ੀ ਗ੍ਰਾਮਰ'], load: () => import('./english') },
  { id: 'maths-syllabus', icon: '📐', count: 8, title: ['Maths: numbers to geometry', 'गणित: संख्या से ज्यामिति तक', 'ਗਣਿਤ: ਸੰਖਿਆ ਤੋਂ ਜਿਓਮੈਟਰੀ ਤੱਕ'], load: () => import('./numbers') },
  { id: 'reasoning-syllabus', icon: '🧠', count: 6, title: ['Reasoning: full syllabus', 'रीज़निंग: पूरा सिलेबस', 'ਰੀਜ਼ਨਿੰਗ: ਪੂਰਾ ਸਿਲੇਬਸ'], load: () => import('./logic') },
  { id: 'general-awareness', icon: '🌏', count: 8, title: ['General awareness', 'सामान्य जागरूकता', 'ਆਮ ਜਾਣਕਾਰੀ'], load: () => import('./gk') },
  { id: 'geography', icon: '🗺️', count: 3, title: ['Geography of India and the world', 'भारत और विश्व का भूगोल', 'ਭਾਰਤ ਅਤੇ ਸੰਸਾਰ ਦਾ ਭੂਗੋਲ'], load: () => import('./geography') },
  { id: 'science', icon: '🔬', count: 3, title: ['Physics and chemistry', 'भौतिकी और रसायन', 'ਭੌਤਿਕ ਅਤੇ ਰਸਾਇਣ ਵਿਗਿਆਨ'], load: () => import('./science') },
  { id: 'punjabi-language', icon: '✍️', count: 5, title: ['Punjabi language', 'पंजाबी भाषा', 'ਪੰਜਾਬੀ ਭਾਸ਼ਾ'], load: () => import('./punjabi') },
  { id: 'english-exam', icon: '📰', count: 4, title: ['English for police and state exams', 'पुलिस और राज्य परीक्षा की अंग्रेज़ी', 'ਪੁਲਿਸ ਅਤੇ ਰਾਜ ਪ੍ਰੀਖਿਆ ਦੀ ਅੰਗਰੇਜ਼ੀ'], load: () => import('./exam-english') },
  { id: 'computer', icon: '💻', count: 4, title: ['Computer and mobile', 'कंप्यूटर और मोबाइल', 'ਕੰਪਿਊਟਰ ਅਤੇ ਮੋਬਾਈਲ'], load: () => import('./computer') },
]
