import { useState } from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Link, usePathname } from 'expo-router';
import { cn } from '../lib/utils';
import { BrandMark } from './brand-mark';
import { PanelDialog } from './ui/panel-dialog';
import { MAIN_NAV, MORE_NAV, isCurrentPath, type NavigationLayoutProps, type NavItem } from './nav-items';

export function NavigationLayout({ children, account }: NavigationLayoutProps) {
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = () => setDrawerOpen(false);

  return (
    <View className="flex-1 flex-row bg-white">
      {wide ? (
        <View className={cn('shrink-0 border-r border-brand-border bg-white', sidebarOpen ? 'w-64' : 'w-12')}>
          <View className={cn('h-16 flex-row items-center border-b border-brand-border', sidebarOpen ? 'justify-between px-3' : 'justify-center')}>
            {sidebarOpen ? <BrandMark /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={sidebarOpen ? 'Свий навигацията' : 'Разгъни навигацията'}
              accessibilityState={{ expanded: sidebarOpen }}
              onPress={() => setSidebarOpen((open) => !open)}
              className="h-9 w-9 items-center justify-center rounded-lg border border-brand-border active:bg-brand-field"
            >
              <Ionicons name="menu-outline" size={21} color="#14251E" />
            </Pressable>
          </View>
          <NavList collapsed={!sidebarOpen} />
          <ProfileFooter account={account} collapsed={!sidebarOpen} />
        </View>
      ) : null}
      <View className="min-w-0 flex-1">
        {children}
        {!wide ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Отвори навигацията"
            accessibilityState={{ expanded: drawerOpen }}
            onPress={() => setDrawerOpen(true)}
            className="absolute bottom-6 left-4 h-11 w-11 items-center justify-center rounded-lg border border-brand-border bg-white active:bg-brand-field"
          >
            <Ionicons name="menu-outline" size={21} color="#14251E" />
          </Pressable>
        ) : null}
      </View>
      {!wide ? (
        <PanelDialog open={drawerOpen} title="Навигация" width="sidebar" onClose={closeDrawer}>
          <NavList onNavigate={closeDrawer} />
          <ProfileFooter account={account} onNavigate={closeDrawer} />
        </PanelDialog>
      ) : null}
    </View>
  );
}

function NavList({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <ScrollView className="flex-1" contentContainerClassName={cn('gap-1 px-2 py-3', collapsed && 'px-1')}>
      {MAIN_NAV.map((item) => (
        <NavRow key={item.path} item={item} active={isCurrentPath(pathname, item.path)} collapsed={collapsed} onNavigate={onNavigate} />
      ))}
      {!collapsed ? (
        <Text className="mb-1 mt-6 px-3 text-xs font-semibold uppercase tracking-wide text-brand-slate">Градски услуги</Text>
      ) : <View className="my-1 border-t border-brand-border" />}
      {MORE_NAV.map((item) => (
        <NavRow key={item.path} item={item} active={isCurrentPath(pathname, item.path)} collapsed={collapsed} onNavigate={onNavigate} />
      ))}
    </ScrollView>
  );
}

function NavRow({ item, active, collapsed, onNavigate }: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link href={item.path as never} asChild onPress={onNavigate}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={item.label}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'min-h-11 flex-row items-center gap-3 rounded-lg px-3 py-2',
          collapsed && 'justify-center px-0',
          active ? 'bg-brand-field' : 'active:bg-brand-field',
        )}
      >
        <Ionicons name={item.icon} size={19} color={active ? '#087443' : '#4C6257'} />
        {!collapsed ? <Text className={cn('flex-1 text-sm', active ? 'font-semibold text-brand-green' : 'font-medium text-brand-ink')}>
          {item.label}
        </Text> : null}
      </Pressable>
    </Link>
  );
}

function ProfileFooter({ account, collapsed = false, onNavigate }: Pick<NavigationLayoutProps, 'account'> & {
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const active = usePathname() === '/profile';

  return (
    <View className={cn('gap-1 border-t border-brand-border p-2', collapsed && 'px-1')}>
      {open ? (
        <Link href="/profile" asChild onPress={() => { setOpen(false); onNavigate?.(); }}>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Профил"
            aria-current={active ? 'page' : undefined}
            className={cn('min-h-10 flex-row items-center gap-2 rounded-lg px-2 active:bg-brand-field', collapsed && 'justify-center px-0')}
          >
            <Ionicons name="person-circle-outline" size={20} color="#14251E" />
            {!collapsed ? <Text className="text-sm text-brand-ink">Профил</Text> : null}
          </Pressable>
        </Link>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Профил на ${account.name}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((current) => !current)}
        className={cn(
          'flex-row items-center gap-2 rounded-lg p-2 active:bg-brand-field',
          active && 'bg-brand-field',
          collapsed && 'justify-center px-0',
        )}
      >
        <View className="h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-field">
          {account.initials
            ? <Text className="text-xs font-semibold text-brand-ink">{account.initials}</Text>
            : <Ionicons name="person-outline" size={17} color="#14251E" />}
        </View>
        {!collapsed ? (
          <>
            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} className="text-sm font-semibold text-brand-ink">{account.name}</Text>
              {account.city ? <Text numberOfLines={1} className="text-xs text-brand-slate">{account.city}</Text> : null}
            </View>
            <Ionicons name="chevron-expand-outline" size={16} color="#4C6257" />
          </>
        ) : null}
      </Pressable>
    </View>
  );
}
