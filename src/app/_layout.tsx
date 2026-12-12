import '../../global.css';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AppShell } from '../components/nav';
import { AppProvider } from '../lib/store';

export default function RootLayout() {
  return (
    <AppProvider>
      <StatusBar style="dark" />
      <AppShell>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } }} />
      </AppShell>
    </AppProvider>
  );
}
