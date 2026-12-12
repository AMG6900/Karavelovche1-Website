import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { Link, useSitemap } from 'expo-router';
import { MAIN_NAV, MORE_NAV, type NavItem } from '../../components/nav-items';
import { Page } from '../../components/page';
import { ScreenHeader } from '../../components/screen-header';
import { Button } from '../../components/ui/button';
import { PanelDialog } from '../../components/ui/panel-dialog';
import { cn } from '../../lib/utils';
import { useApp } from '../../lib/store';

const publicDocuments: NavItem = { label: 'Публични документи', path: '/proposal-documents', icon: 'document-text-outline' };
const interests: NavItem[] = [
  ...MAIN_NAV.filter(({ path }) => path !== '/my-city'),
  ...MORE_NAV,
  publicDocuments,
];
const GAP = 12;

function readInterests(value: string | null): string[] {
  try {
    const paths: unknown = value === null ? [] : JSON.parse(value);
    if (!Array.isArray(paths)) return [];
    return [...new Set(paths.filter((path): path is string => typeof path === 'string' && interests.some((item) => item.path === path)))];
  } catch {
    return [];
  }
}

export default function MyCityScreen() {
  const { profile } = useApp();
  return profile ? <MyCity key={profile.id} userId={profile.id} /> : null;
}

function MyCity({ userId }: { userId: number }) {
  const storageKey = `egrad.my-city.v1:${userId}`;
  const { height } = useWindowDimensions();
  const sitemap = useSitemap();
  const hasPublicDocuments = sitemap?.children.some(({ href }) => href === publicDocuments.path);
  const availableInterests = hasPublicDocuments ? interests : interests.filter((item) => item !== publicDocuments);
  const [availableWidth, setAvailableWidth] = useState(0);
  const [selected, setSelected] = useState<string[] | null>(null);
  const [draft, setDraft] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);

  useEffect(() => {
    let current = true;
    AsyncStorage.getItem(storageKey)
      .then((value) => { if (current) setSelected(readInterests(value)); })
      .catch(() => {
        if (!current) return;
        setSelected([]);
        setError('Интересите не могат да се заредят.');
      });
    return () => { current = false; };
  }, [storageKey]);

  const tileSize = Math.max(0, Math.floor(Math.min(
    (availableWidth - GAP) / 2,
    Math.max(115, (height - 145) / 2),
  )));
  const iconSize = Math.min(64, Math.max(28, Math.round(tileSize / 5)));

  async function saveInterests() {
    if (!draft || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      await AsyncStorage.setItem(storageKey, JSON.stringify(draft));
      setSelected(draft);
      setDraft(null);
    } catch {
      setError('Интересите не бяха запазени. Опитайте отново.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <Page>
      <ScreenHeader title="Моят Град" />
      {error && draft === null ? <Text accessibilityRole="alert" className="text-sm text-destructive">{error}</Text> : null}
      <View onLayout={(event) => setAvailableWidth(event.nativeEvent.layout.width)}>
        {selected !== null && tileSize > 0 ? (
          <View
            className="flex-row flex-wrap justify-center self-center"
            style={{ width: tileSize * 2 + GAP, gap: GAP }}
          >
            {selected.map((path) => {
              const item = availableInterests.find((interest) => interest.path === path);
              if (!item) return null;
              return (
                <Link key={item.path} href={item.path as never} asChild>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={item.label}
                    className="shrink-0 items-center justify-center gap-3 rounded-xl border border-brand-border bg-white px-2 active:bg-brand-field web:hover:bg-brand-field"
                    style={{ width: tileSize, height: tileSize }}
                  >
                    <Ionicons name={item.icon} size={iconSize} color="#087443" />
                    <Text className="text-center text-base font-semibold leading-6 text-brand-ink sm:text-xl">{item.label}</Text>
                  </Pressable>
                </Link>
              );
            })}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Добави интерес"
              onPress={() => {
                setError(null);
                setDraft(selected);
              }}
              className="shrink-0 items-center justify-center gap-3 rounded-xl border border-dashed border-input bg-white px-2 active:bg-brand-field web:hover:bg-brand-field"
              style={{ width: tileSize, height: tileSize }}
            >
              <Ionicons name="add" size={iconSize} color="#087443" />
              <Text className="text-center text-base font-semibold leading-6 text-brand-ink sm:text-xl">Добави интерес</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
      <PanelDialog open={draft !== null} title="Добави интерес" onClose={() => {
        if (!savingRef.current) setDraft(null);
      }}>
        {draft !== null ? (
          <>
            {availableInterests.map((item) => {
              const checked = draft.includes(item.path);
              return (
                <Pressable
                  key={item.path}
                  accessibilityRole="checkbox"
                  accessibilityLabel={item.label}
                  accessibilityState={{ checked, disabled: saving }}
                  disabled={saving}
                  onPress={() => setDraft((current) => current && (
                    current.includes(item.path) ? current.filter((path) => path !== item.path) : [...current, item.path]
                  ))}
                  className={cn(
                    'min-h-11 flex-row items-center gap-3 rounded-lg border px-3 py-2',
                    checked ? 'border-brand-border bg-brand-field' : 'border-transparent bg-white active:bg-brand-field',
                  )}
                >
                  <Ionicons name={item.icon} size={20} color="#087443" />
                  <Text className="flex-1 text-sm font-medium text-brand-ink">{item.label}</Text>
                  <View className={cn('h-5 w-5 items-center justify-center rounded border', checked ? 'border-primary bg-primary' : 'border-input bg-white')}>
                    {checked ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
                  </View>
                </Pressable>
              );
            })}
            {error ? <Text accessibilityRole="alert" className="text-sm text-destructive">{error}</Text> : null}
            <Button title={saving ? 'Записване…' : 'Запази'} disabled={saving} onPress={() => void saveInterests()} />
          </>
        ) : null}
      </PanelDialog>
    </Page>
  );
}
