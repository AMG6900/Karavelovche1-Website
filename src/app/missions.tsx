import { useState } from 'react';
import { Text, View } from 'react-native';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Chip } from '../components/chip';
import { Page } from '../components/page';
import { ScreenHeader } from '../components/screen-header';
import { MISSIONS, WHEN_LABEL, type Mission } from '../lib/data';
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
  const { joinedMissions, toggleMission } = useApp();
  const [when, setWhen] = useState<WhenFilter>('any');
  const [access, setAccess] = useState<AccessFilter>('any');

  const visible = MISSIONS.filter(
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

      {visible.map((mission) => {
        const joined = joinedMissions.includes(mission.id);
        const free = mission.spots - mission.taken - (joined ? 1 : 0);
        const full = free <= 0 && !joined;

        return (
          <Card key={mission.id} className="gap-3">
            <Text className="text-lg font-semibold text-brand-ink">{mission.title}</Text>
            <Text className="text-base leading-6 text-brand-slate">{mission.description}</Text>

            <View className="flex-row flex-wrap gap-2">
              <Badge label={WHEN_LABEL[mission.when]} />
              <Badge label={mission.duration} />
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
                onPress={() => toggleMission(mission.id)}
                className="px-5"
              />
            </View>

            {joined ? (
              <View className="rounded-md bg-brand-mint px-3 py-2">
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