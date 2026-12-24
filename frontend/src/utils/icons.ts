import {
  Apple, Bed, Bike, BookOpen, Brain, Code, Coffee, Droplets, Dumbbell, Footprints, GraduationCap, Heart, Languages,
  Leaf, Moon, Music, PenLine, Pill, Smartphone, Sparkles, Sunrise, Target, Users, Wallet, type LucideIcon,
} from 'lucide-react';

/** Keys are stored in the database; backend/notifications/Notifier.php maps the same keys to emoji. */
export const HABIT_ICONS: Record<string, { icon: LucideIcon; label: string }> = {
  target: { icon: Target, label: 'Nishon' },
  book: { icon: BookOpen, label: 'Kitob' },
  dumbbell: { icon: Dumbbell, label: 'Sport' },
  droplets: { icon: Droplets, label: 'Suv' },
  sunrise: { icon: Sunrise, label: 'Tong' },
  languages: { icon: Languages, label: 'Til' },
  footprints: { icon: Footprints, label: 'Sayr' },
  moon: { icon: Moon, label: 'Oy' },
  bed: { icon: Bed, label: 'Uyqu' },
  brain: { icon: Brain, label: 'Zehn' },
  pen: { icon: PenLine, label: 'Yozish' },
  code: { icon: Code, label: 'Dasturlash' },
  graduation: { icon: GraduationCap, label: 'O‘qish' },
  apple: { icon: Apple, label: 'Ovqatlanish' },
  heart: { icon: Heart, label: 'Yurak' },
  bike: { icon: Bike, label: 'Velosiped' },
  pill: { icon: Pill, label: 'Dori' },
  leaf: { icon: Leaf, label: 'Tabiat' },
  coffee: { icon: Coffee, label: 'Qahva' },
  wallet: { icon: Wallet, label: 'Hamyon' },
  music: { icon: Music, label: 'Musiqa' },
  users: { icon: Users, label: 'Yaqinlar' },
  phone: { icon: Smartphone, label: 'Telefon' },
  sparkles: { icon: Sparkles, label: 'Tozalik' },
};
export const habitIcon = (key: string): LucideIcon => HABIT_ICONS[key]?.icon ?? Target;

export const HABIT_COLORS: { value: string; label: string }[] = [
  { value: '#8955F6', label: 'Binafsha' },
  { value: '#B58CFF', label: 'Och binafsha' },
  { value: '#5B8DEF', label: 'Ko‘k' },
  { value: '#46AEB9', label: 'Moviy' },
  { value: '#39C98A', label: 'Yashil' },
  { value: '#D9A24A', label: 'Oltin' },
  { value: '#DE6F7A', label: 'Pushti' },
  { value: '#929292', label: 'Kulrang' },
];
