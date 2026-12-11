import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { clsx } from 'clsx';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { Page } from '../../components/page';
import { ScreenHeader } from '../../components/screen-header';
import { TOPICS } from '../../lib/data';
import { useApp } from '../../lib/store';

// Профил: данни на гражданина, избор на теми за известия и изход от акаунта.
export default function ProfileScreen() {
  const { profile, topics, toggleTopic, signOut } = useApp();
  const [busy, setBusy] = useState(false);

  const logout = async () => {
    setBusy(true);
    await signOut();
    setBusy(false);
    router.replace('/welcome');
  };

  return (
    <Page>
      <ScreenHeader
        title="Профил"
        subtitle={profile ? `${profile.firstName} ${profile.lastName} · ${profile.city}` : undefined}
      />

      <Card className="gap-1">
        <Text className="text-base font-semibold text-brand-ink">Акаунт</Text>
        <Text className="text-sm text-brand-slate">Имейл или телефон</Text>
        <Text className="text-base text-brand-ink">{profile?.contact}</Text>
      </Card>

      <Card className="gap-1">
        <Text className="text-base font-semibold text-brand-ink">Теми на известията</Text>
        <Text className="mb-1 text-sm text-brand-slate">Известията се показват само за избраните теми.</Text>
        {TOPICS.map((topic) => {
          const on = topics.includes(topic.id);
          return (
            <Pressable
              key={topic.id}
              accessibilityRole="switch"
              accessibilityLabel={topic.label}
              accessibilityState={{ checked: on }}
              onPress={() => toggleTopic(topic.id)}
              className="flex-row items-center justify-between border-t border-brand-border py-3.5"
            >
              <Text className="flex-1 text-base text-brand-ink">{topic.label}</Text>
              <View className={clsx('h-6 w-11 justify-center rounded-full px-0.5', on ? 'bg-brand-green' : 'bg-brand-border')}>
                <View className={clsx('h-5 w-5 rounded-full bg-white', on ? 'self-end' : 'self-start')} />
              </View>
            </Pressable>
          );
        })}
      </Card>

      <Card className="gap-2">
        <Text className="text-base font-semibold text-brand-ink">Данни и поверителност</Text>
        <Text className="text-base leading-6 text-brand-slate">
          Събираме само данните, необходими за известията и мисиите. Можете да поискате преглед, износ или изтриване.
        </Text>
      </Card>

      <Button
        title={busy ? 'Излизане…' : 'Излез от акаунта'}
        variant="outline"
        disabled={busy}
        onPress={logout}
        className="self-start px-6"
      />
    </Page>
  );
}
