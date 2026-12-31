import { Bell, BookOpen, CalendarCheck, Gift, Globe, GraduationCap, Heart, LayoutDashboard, LibraryBig, ListChecks, MessageCircle, MessageCircleQuestion, Newspaper, PlayCircle, ShoppingBag, ShoppingCart, Trophy, User, Users, WalletCards, Zap } from 'lucide-react'

/** Every feature a student has. Home, the phone menu and the dashboard use this one list. */
export const FEATURES = {
  learn: { to: '/learn', label: 'Learn', icon: PlayCircle },
  classes: { to: '/classes', label: 'Classes 1 to 12', icon: GraduationCap },
  tests: { to: '/tests', label: 'Mock tests', icon: ListChecks },
  updates: { to: '/updates', label: 'Exam updates', icon: Newspaper },
  affairs: { to: '/current-affairs', label: 'Current affairs', icon: Globe },
  quiz: { to: '/tests#daily', label: 'Daily quiz', icon: Zap },
  material: { to: '/products', label: 'Study material', icon: BookOpen },
  doubts: { to: '/doubts', label: 'Doubts', icon: MessageCircleQuestion },
  groups: { to: '/communities', label: 'Communities', icon: Users },
  chats: { to: '/dashboard/messages', label: 'Messages', icon: MessageCircle, badge: 'chats' },
  leaders: { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  home: { to: '/dashboard', label: 'My study', icon: LayoutDashboard, end: true },
  library: { to: '/dashboard/library', label: 'Library', icon: LibraryBig },
  myTests: { to: '/dashboard/tests', label: 'My tests', icon: ListChecks },
  planner: { to: '/dashboard/planner', label: 'Planner', icon: CalendarCheck },
  bell: { to: '/dashboard/notifications', label: 'Notifications', icon: Bell, badge: 'notifications' },
  cart: { to: '/dashboard/cart', label: 'Cart', icon: ShoppingCart, badge: 'cart' },
  wishlist: { to: '/dashboard/wishlist', label: 'Wishlist', icon: Heart },
  orders: { to: '/dashboard/orders', label: 'Orders', icon: ShoppingBag },
  wallet: { to: '/dashboard/wallet', label: 'Wallet', icon: WalletCards },
  refer: { to: '/dashboard/refer-earn', label: 'Refer & earn', icon: Gift },
  profile: { to: '/dashboard/profile', label: 'Profile', icon: User },
}
export const pickFeatures = (...names) => names.map((n) => FEATURES[n])
