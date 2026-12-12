import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card } from '../components/ui/card';
import { Page } from '../components/page';
import { ScreenHeader } from '../components/screen-header';
import { apiGet, apiSend } from '../lib/api';
import type { Report, ReportCategory } from '../lib/data';
import { formatDate } from '../lib/format';
import { useApp } from '../lib/store';

type IconName = ComponentProps<typeof Ionicons>['name'];

const CATEGORIES: { value: ReportCategory; label: string; icon: IconName }[] = [
  { value: 'осветление', label: 'Осветление', icon: 'bulb-outline' },
  { value: 'тротоар', label: 'Тротоар', icon: 'walk' },
  { value: 'табела', label: 'Табела/указател', icon: 'location-outline' },
  { value: 'друго', label: 'Друго', icon: 'ellipsis-horizontal-outline' },
];

const STATUS_LABEL: Record<Report['status'], string> = {
  'нов': 'Нов',
  'приет': 'Приет',
  'поправен': 'Поправен',
};

const STATUS_TONE: Record<Report['status'], 'neutral' | 'primary' | 'success'> = {
  'нов': 'neutral',
  'приет': 'primary',
  'поправен': 'success',
};

// „Подай сигнал”: снимка + описание + локация. Статус на подадените сигнали.
export default function ReportScreen() {
  const { token } = useApp();
  const [category, setCategory] = useState<ReportCategory>('осветление');
  const [place, setPlace] = useState('');
  const [description, setDescription] = useState('');
  const [reports, setReports] = useState<Report[]>([]);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    apiGet<{ reports: Report[] }>('/api/reports', token)
      .then((r) => setReports(r.reports))
      .catch((e: Error) => setError(e.message));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setSent(false);
    try {
      await apiSend('/api/reports', 'POST', token, { category, place, description });
      setPlace('');
      setDescription('');
      setSent(true);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Грешка при изпращането.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <ScreenHeader
        title="Подай сигнал"
        subtitle="Снимка и кратко описание на проблема — общината потвърждава приема"
      />

      <Card className="gap-3">
        <Text className="text-base font-semibold text-brand-ink">Категория</Text>
        <View className="flex-row flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Pressable
              key={c.value}
              accessibilityRole="radio"
              accessibilityState={{ selected: category === c.value }}
              onPress={() => setCategory(c.value)}
              className={
                category === c.value
                  ? 'flex-row items-center gap-2 rounded-full bg-brand-green px-3.5 py-2'
                  : 'flex-row items-center gap-2 rounded-full border border-brand-border bg-white px-3.5 py-2'
              }
            >
              <Ionicons name={c.icon} size={16} color={category === c.value ? '#FFFFFF' : '#008A47'} />
              <Text
                className={category === c.value ? 'text-sm font-medium text-white' : 'text-sm text-brand-slate'}
              >
                {c.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </Card>

      <Card className="gap-3">
        <Text className="text-base font-semibold text-brand-ink">Локация</Text>
        <Input
          accessibilityLabel="Локация на проблема"
          placeholder="ул. „Тиха“ 12"
          value={place}
          onChangeText={setPlace}
          
        />
        <Text className="text-base font-semibold text-brand-ink">Описание</Text>
        <Input
          accessibilityLabel="Описание на проблема"
          placeholder="Какъв е проблемът?"
          value={description}
          onChangeText={setDescription}
          multiline
          
        />
      </Card>

      {error ? <Text className="text-sm text-red-700">{error}</Text> : null}

      <Button
        title={busy ? 'Изпращане…' : sent ? 'Сигналът е подаден ✓' : 'Подай сигнал'}
        variant={sent ? 'outline' : 'default'}
        disabled={busy || place.trim().length < 2 || description.trim().length < 5}
        onPress={submit}
        className="self-start px-6"
      />

      <Text className="text-base font-bold text-brand-ink">Моите сигнали</Text>
      <View className="gap-3">
        {reports.map((r) => (
          <Card key={r.id} className="gap-2">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="flex-1 text-base font-semibold text-brand-ink" numberOfLines={2}>
                {r.description}
              </Text>
              <Badge label={STATUS_LABEL[r.status]} tone={STATUS_TONE[r.status]} />
            </View>
            <Text className="text-sm text-brand-slate">
              {r.place} · {formatDate(r.createdAt)}
            </Text>
          </Card>
        ))}
        {reports.length === 0 ? <Text className="text-sm text-brand-slate">Все още нямате подадени сигнали.</Text> : null}
      </View>
    </Page>
  );
}