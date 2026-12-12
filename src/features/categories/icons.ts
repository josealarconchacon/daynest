import {
  BookOpen,
  Briefcase,
  Dumbbell,
  Heart,
  House,
  ShoppingCart,
  type LucideIcon,
} from 'lucide-react';

export const CATEGORY_ICONS = [
  { id: 'home', label: 'Home', Icon: House },
  { id: 'briefcase', label: 'Work', Icon: Briefcase },
  { id: 'heart', label: 'Health', Icon: Heart },
  { id: 'shopping-cart', label: 'Shopping', Icon: ShoppingCart },
  { id: 'book-open', label: 'Reading', Icon: BookOpen },
  { id: 'dumbbell', label: 'Fitness', Icon: Dumbbell },
] as const satisfies readonly { id: string; label: string; Icon: LucideIcon }[];

export type CategoryIcon = (typeof CATEGORY_ICONS)[number]['id'];

export const CATEGORY_ICON_IDS = CATEGORY_ICONS.map((i) => i.id) as [
  CategoryIcon,
  ...CategoryIcon[],
];
