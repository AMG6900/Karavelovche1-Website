import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Redirect, usePathname } from 'expo-router';
import { useApp } from '../lib/store';
import { NavigationLayout } from './navigation-layout';

export function AppShell({ children }: { children: ReactNode }) {
  const { profile, ready } = useApp();
  const pathname = usePathname();

  if (!ready) {
    return (
      <View className="flex-1 items-center justify-center bg-brand-neutral">
        <ActivityIndicator size="large" color="#087443" />
      </View>
    );
  }

  if (!profile) {
    if (pathname !== '/welcome') return <Redirect href="/welcome" />;
    return <>{children}</>;
  }

  const names = [profile.firstName, profile.lastName].map((name) => name.trim()).filter(Boolean);
  const account = {
    name: names.join(' ') || 'Профил',
    initials: names.map((name) => Array.from(name)[0]).join('').toLocaleUpperCase('bg'),
    city: profile.city,
  };

  return <NavigationLayout account={account}>{children}</NavigationLayout>;
}
