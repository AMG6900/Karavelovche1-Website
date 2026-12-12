import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Chip } from '../components/chip';
import { Page } from '../components/page';
import { ScreenHeader } from '../components/screen-header';
import { apiGet } from '../lib/api';
import { WHEN_LABEL, formatDuration, type Mission } from '../lib/data';
import { useApp } from '../lib/store';

type WhenFilter = Mission['when'] | 'any';
type AccessFilter = Mission['access'] | 'any';

const WHEN_OPTIONS: { value: WhenFilter; label: string }[] = [
  { value: 'any', label: 'Всяко време' },
  { value: 'morning', label: WHEN_LABEL.morning },
  { value: 'afternoon', label: WHEN_LABEL.afternoon },
  { value: 'weekend', label: WHEN_LABEL.weekend },
];

const ACCESS_OPTIONS: { value: AccessFilter; label: string }[] = [
  { value: 'any', label: 'Всеки начин' },
  { value: 'walk', label: 'Пеша' },
  { value: 'bus', label: 'Градски транспорт' },
];

export default function MissionsScreen() {
  const { token, joinedMissions, toggleMission } = useApp();
  const [when, setWhen] = useState<WhenFilter>('any');
  const [access, setAccess] = useState<AccessFilter>('any');
  const [missions, setMissions] = useState<Mission[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    apiGet<{ missions: Mission[] }>('/api/missions', token)
      .then((r) => setMissions(r.missions))
      .catch((e: Error) => setError(e.message));

  // Записването променя заетите места, затова списъкът се презарежда след всяка промяна.
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, joinedMissions.length]);

  const onToggle = async (id: number) => {
    setError(null);
    try {
      await toggleMission(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Грешка при записването.');
    }
  };

  const visible = (missions ?? []).filter(
    (m) => (when === 'any' || m.when === when) && (access === 'any' || m.access === access),
  );

  return (
    <Page>
      <ScreenHeader
        title="Доброволчески мисии"
        subtitle="Кратки задачи от банката на Младежкия център"
      />

      <View className="gap-2">
        <Text className="text-sm font-medium text-brand-slate">Време</Text>
        <View className="flex-row flex-wrap gap-2">
          {WHEN_OPTIONS.map((o) => (
            <Chip key={o.value} label={o.label} selected={when === o.value} onPress={() => setWhen(o.value)} />
          ))}
        </View>
      </View>

      <View className="gap-2">
        <Text className="text-sm font-medium text-brand-slate">Достъпност</Text>
        <View className="flex-row flex-wrap gap-2">
          {ACCESS_OPTIONS.map((o) => (
            <Chip key={o.value} label={o.label} selected={access === o.value} onPress={() => setAccess(o.value)} />
          ))}
        </View>
      </View>

      {error ? (
        <Card>
          <Text className="text-base text-brand-ink">{error}</Text>
        </Card>
      ) : null}

      {missions !== null && visible.length === 0 ? (
        <Card>
          <Text className="text-base text-brand-slate">Няма мисии по избраните филтри.</Text>
        </Card>
      ) : null}

      {visible.map((mission) => {
        const joined = joinedMissions.includes(mission.id);
        const free = mission.spots - mission.taken;
        const full = free <= 0 && !joined;

        return (
          <Card key={mission.id} className="gap-3">
            <Text className="text-lg font-semibold text-brand-ink">{mission.title}</Text>
            <Text className="text-base leading-6 text-brand-slate">{mission.description}</Text>

            <View className="flex-row flex-wrap gap-2">
              <Badge label={WHEN_LABEL[mission.when]} />
              <Badge label={formatDuration(mission.durationMin)} />
              <Badge label={mission.access === 'walk' ? 'Пеша' : 'Градски транспорт'} />
              {mission.skills.map((s) => (
                <Badge key={s} label={s} tone="primary" />
              ))}
            </View>

            <View className="flex-row items-center justify-between gap-3">
              <Text className="text-sm text-brand-slate">
                {full ? 'Няма свободни места' : `Свободни места: ${Math.max(free, 0)}`}
              </Text>
              <Button
                title={joined ? 'Отпиши се' : 'Запиши се'}
                variant={joined ? 'outline' : 'default'}
                disabled={full}
                onPress={() => void onToggle(mission.id)}
                className="px-5"
              />
            </View>

            {joined ? (
              <View className="rounded-md bg-brand-field px-3 py-2">
                <Text className="text-sm text-brand-ink">
                  Записахте се. Организаторът ще потвърди участието ви.
                </Text>
              </View>
            ) : null}
          </Card>
        );
      })}
    </Page>
  );
}