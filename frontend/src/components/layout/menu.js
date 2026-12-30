import { Bell, BookOpen, CalendarCheck, Gift, GraduationCap, Heart, LayoutDashboard, LibraryBig, ListChecks, MessageCircle, MessageCircleQuestion, Newspaper, PlayCircle, ShoppingBag, ShoppingCart, Trophy, User, Users, WalletCards, Zap } from 'lucide-react'

/** Every feature a student has, with its own colour. Home, the phone menu and the dashboard use this one list. */
export const FEATURES = {
  learn: { to: '/learn', label: 'Learn', icon: PlayCircle, color: '#c2410c' },
  classes: { to: '/classes', label: 'Classes 1 to 12', icon: GraduationCap, color: '#1f3dbb' },
  tests: { to: '/tests', label: 'Mock tests', icon: ListChecks, color: '#0b6b5b' },
  updates: { to: '/updates', label: 'Exam updates', icon: Newspaper, color: '#b3261e' },
  quiz: { to: '/tests#daily', label: 'Daily quiz', icon: Zap, color: '#8a5a00' },
  material: { to: '/products', label: 'Study material', icon: BookOpen, color: '#6b2fa0' },
  doubts: { to: '/doubts', label: 'Doubts', icon: MessageCircleQuestion, color: '#0f5f8a' },
  groups: { to: '/communities', label: 'Communities', icon: Users, color: '#a3195b' },
  chats: { to: '/dashboard/messages', label: 'Messages', icon: MessageCircle, color: '#1a7f42', badge: 'chats' },
  leaders: { to: '/leaderboard', label: 'Leaderboard', icon: Trophy, color: '#7c2d12' },
  home: { to: '/dashboard', label: 'My study', icon: LayoutDashboard, color: '#1f3dbb', end: true },
  library: { to: '/dashboard/library', label: 'Library', icon: LibraryBig, color: '#4338ca' },
  myTests: { to: '/dashboard/tests', label: 'My tests', icon: ListChecks, color: '#0b6b5b' },
  planner: { to: '/dashboard/planner', label: 'Planner', icon: CalendarCheck, color: '#155e75' },
  bell: { to: '/dashboard/notifications', label: 'Notifications', icon: Bell, color: '#b3261e', badge: 'notifications' },
  cart: { to: '/dashboard/cart', label: 'Cart', icon: ShoppingCart, color: '#8a5a00', badge: 'cart' },
  wishlist: { to: '/dashboard/wishlist', label: 'Wishlist', icon: Heart, color: '#a3195b' },
  orders: { to: '/dashboard/orders', label: 'Orders', icon: ShoppingBag, color: '#7c2d12' },
  wallet: { to: '/dashboard/wallet', label: 'Wallet', icon: WalletCards, color: '#0f5f8a' },
  refer: { to: '/dashboard/refer-earn', label: 'Refer & earn', icon: Gift, color: '#c2410c' },
  profile: { to: '/dashboard/profile', label: 'Profile', icon: User, color: '#353d5c' },
}
export const pickFeatures = (...names) => names.map((n) => FEATURES[n])
