// Course names for lists. Lessons load only when a course is opened.
export const COURSES = [
  { id: 'maths-tricks', icon: '🧮', color: '#0b6b5b', count: 8, title: ['Maths tricks', 'गणित की ट्रिक्स', 'ਗਣਿਤ ਦੀਆਂ ਟ੍ਰਿਕਸ'], load: () => import('./maths') },
  { id: 'indian-history', icon: '🏛️', color: '#9a3412', count: 7, title: ['Indian history', 'भारत का इतिहास', 'ਭਾਰਤ ਦਾ ਇਤਿਹਾਸ'], load: () => import('./history') },
  { id: 'punjab', icon: '🌾', color: '#1f3dbb', count: 6, title: ['All about Punjab', 'पंजाब: सब कुछ', 'ਪੰਜਾਬ: ਸਭ ਕੁਝ'], load: () => import('./punjab') },
  { id: 'vitamins-science', icon: '🥕', color: '#a3195b', count: 5, title: ['Vitamins, body and science', 'विटामिन, शरीर और विज्ञान', 'ਵਿਟਾਮਿਨ, ਸਰੀਰ ਅਤੇ ਵਿਗਿਆਨ'], load: () => import('./health') },
  { id: 'reasoning', icon: '🧩', color: '#6b2fa0', count: 5, title: ['Reasoning', 'रीज़निंग', 'ਰੀਜ਼ਨਿੰਗ'], load: () => import('./reasoning') },
  { id: 'polity', icon: '⚖️', color: '#155e75', count: 3, title: ['Constitution of India', 'भारत का संविधान', 'ਭਾਰਤ ਦਾ ਸੰਵਿਧਾਨ'], load: () => import('./polity') },
  { id: 'english', icon: '🔤', color: '#7c2d12', count: 3, title: ['English grammar', 'अंग्रेज़ी ग्रामर', 'ਅੰਗਰੇਜ਼ੀ ਗ੍ਰਾਮਰ'], load: () => import('./english') },
]
