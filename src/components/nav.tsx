import { useCallback, useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Redirect, useCanGoBack, usePathname, useRouter } from 'expo-router';
import { clsx } from 'clsx';
import { useApp } from '../lib/store';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type NavItem = { id: string; label: string; path: string; icon: IconName };

// Основни раздели. Навигацията е винаги отляво – на широк екран като лента, на малък като панел.
export const MAIN_NAV: NavItem[] = [
  { id: 'services', label: 'Услуги', path: '/services', icon: 'grid-outline' },
  { id: 'docs', label: 'Документи', path: '/docs', icon: 'folder-open-outline' },
  { id: 'feed', label: 'Лента', path: '/feed', icon: 'newspaper-outline' },
  { id: 'profile', label: 'Профил', path: '/profile', icon: 'person-circle-outline' },
];

// Допълнителни страници.
export const MORE_NAV: NavItem[] = [
  { id: 'projects', label: 'Квартални проекти', path: '/projects', icon: 'bulb-outline' },
  { id: 'missions', label: 'Доброволчески мисии', path: '/missions', icon: 'hand-left-outline' },
  { id: 'report', label: 'Подай сигнал', path: '/report', icon: 'warning-outline' },
  { id: 'consultations', label: 'Обществени обсъждания', path: '/consultations', icon: 'chatbubbles-outline' },
  { id: 'polls', label: 'Анкети', path: '/polls', icon: 'checkbox-outline' },
  { id: 'transport', label: 'Транспортна схема', path: '/transport', icon: 'bus-outline' },
];

const LOGO = require('../../assets/logo-horizontal.png');
const WIDE_BREAKPOINT = 900;
const SIDEBAR_WIDTH = 248;

type NavState = { wide: boolean; sidebarOpen: boolean; toggleNav: () => void };

// Общата рамка: навигацията е отляво, горната лента е една и съща на всички страници.
// Без активен акаунт се показва само екранът за регистрация.
export function AppShell({ children }: { children: ReactNode }) {
  const { profile, ready } = useApp();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const wide = width >= WIDE_BREAKPOINT;
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const toggleNav = useCallback(() => {
    if (wide) setSidebarOpen((o) => !o);
    else setDrawerOpen((o) => !o);
  }, [wide]);

  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  if (!ready) {
    return (
      <View className="flex-1 items-center justify-center bg-brand-neutral">
        <ActivityIndicator size="large" color="#008A47" />
      </View>
    );
  }

  if (!profile) {
    if (pathname !== '/welcome') return <Redirect href="/welcome" />;
    return <>{children}</>;
  }

  const state: NavState = { wide, sidebarOpen, toggleNav };
  const showLogoInBar = !wide || !sidebarOpen;

  if (wide) {
    return (
      <View className="flex-1 flex-row bg-brand-neutral">
        {sidebarOpen ? <Sidebar /> : null}
        <View className="flex-1">
          <TopBar state={state} showLogo={showLogoInBar} />
          <View className="flex-1">{children}</View>
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-brand-neutral">
      <TopBar state={state} showLogo={showLogoInBar} />
      <View className="flex-1">{children}</View>
      <Drawer visible={drawerOpen} onClose={closeDrawer} />
    </View>
  );
}

function TopBar({ state, showLogo }: { state: NavState; showLogo: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const canGoBack = useCanGoBack() && pathname !== '/services';
  const label = state.wide ? (state.sidebarOpen ? 'Скрий навигацията' : 'Покажи навигацията') : 'Отвори навигацията';

  return (
    <View className="h-14 flex-row items-center gap-1 border-b border-brand-border bg-white px-2">
      <IconButton
        label={label}
        icon={state.wide && state.sidebarOpen ? 'close-outline' : 'menu-outline'}
        onPress={state.toggleNav}
      />
      {canGoBack ? <IconButton label="Назад" icon="chevron-back" onPress={() => router.back()} /> : null}
      {showLogo ? (
        <Image
          source={LOGO}
          accessibilityLabel="е-Град"
          resizeMode="contain"
          style={{ width: 120, height: 36, marginLeft: 4 }}
        />
      ) : null}
    </View>
  );
}

function IconButton({ label, icon, onPress }: { label: string; icon: IconName; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      className="h-10 w-10 items-center justify-center rounded-full active:bg-brand-field"
    >
      <Ionicons name={icon} size={24} color="#0B0F13" />
    </Pressable>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const router = useRouter();
  const pathname = usePathname();

  const go = (path: string) => {
    router.push(path as never);
    onNavigate?.();
  };

  const isActive = (path: string) => pathname === path || pathname.startsWith(`${path}/`);

  return (
    <ScrollView className="flex-1" contentContainerClassName="gap-1.5 px-3 pb-6">
      {MAIN_NAV.map((item) => (
        <NavRow key={item.id} item={item} active={isActive(item.path)} onPress={() => go(item.path)} />
      ))}
      <Text className="mt-5 px-4 pb-1 text-xs font-semibold uppercase text-brand-slate">Още</Text>
      {MORE_NAV.map((item) => (
        <NavRow key={item.id} item={item} active={isActive(item.path)} onPress={() => go(item.path)} />
      ))}
    </ScrollView>
  );
}

function NavRow({ item, active, onPress }: { item: NavItem; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityState={{ selected: active }}
      accessibilityLabel={item.label}
      onPress={onPress}
      className={clsx(
        'flex-row items-center gap-3 rounded-full px-4 py-2.5',
        active ? 'bg-brand-mint' : 'bg-transparent active:bg-brand-field',
      )}
    >
      <Ionicons name={item.icon} size={22} color={active ? '#008A47' : '#111827'} />
      <Text className={clsx('flex-1 text-base', active ? 'font-semibold text-brand-green' : 'text-brand-slate')}>
        {item.label}
      </Text>
    </Pressable>
  );
}

function Sidebar() {
  return (
    <View className="h-full border-r border-brand-border bg-white py-4" style={{ width: SIDEBAR_WIDTH }}>
      <View className="mb-4 px-4">
        <Image source={LOGO} accessibilityLabel="е-Град" resizeMode="contain" style={{ width: 200, height: 82 }} />
      </View>
      <NavList />
    </View>
  );
}

// Малък екран: навигацията се отваря отляво и се затваря с тап извън панела.
function Drawer({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 flex-row">
        <View className="h-full border-r border-brand-border bg-white py-4" style={{ width: 280 }}>
          <View className="mb-4 px-4">
            <Image source={LOGO} accessibilityLabel="е-Град" resizeMode="contain" style={{ width: 200, height: 82 }} />
          </View>
          <NavList onNavigate={onClose} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Затвори навигацията"
          onPress={onClose}
          className="flex-1 bg-black/40"
        />
      </View>
    </Modal>
  );
}
