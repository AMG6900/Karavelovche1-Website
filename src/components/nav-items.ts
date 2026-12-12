import type { ComponentProps, ReactNode } from 'react';
import type { Ionicons } from '@expo/vector-icons';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export type NavItem = { label: string; path: string; icon: IconName };

export type NavigationLayoutProps = {
  children: ReactNode;
  account: { name: string; initials: string; city: string };
};

export const MAIN_NAV: NavItem[] = [
  { label: 'Моят Град', path: '/my-city', icon: 'location-outline' },
  { label: 'Услуги', path: '/services', icon: 'grid-outline' },
  { label: 'Документи', path: '/docs', icon: 'folder-open-outline' },
  { label: 'Лента', path: '/feed', icon: 'newspaper-outline' },
];

export const MORE_NAV: NavItem[] = [
  { label: 'Квартални проекти', path: '/projects', icon: 'bulb-outline' },
  { label: 'Доброволчески мисии', path: '/missions', icon: 'hand-left-outline' },
  { label: 'Подай сигнал', path: '/report', icon: 'warning-outline' },
  { label: 'Обществени обсъждания', path: '/consultations', icon: 'chatbubbles-outline' },
  { label: 'Анкети', path: '/polls', icon: 'checkbox-outline' },
  { label: 'Транспортна схема', path: '/transport', icon: 'bus-outline' },
];

export function isCurrentPath(pathname: string, path: string) {
  return pathname === path || (path === '/projects' && pathname.startsWith('/project/'));
}
