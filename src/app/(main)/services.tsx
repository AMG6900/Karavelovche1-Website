import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Badge } from '../../components/ui/badge';
import { Card } from '../../components/ui/card';
import { IconBadge } from '../../components/icon-badge';
import { Page } from '../../components/page';
import { ScreenHeader } from '../../components/screen-header';
import { apiGet } from '../../lib/api';
import { useApp } from '../../lib/store';

type IconName = ComponentProps<typeof Ionicons>['name'];

// Навигацията на услугите (структура на екрана). Броевете и статусите идват от API-то.
type ServiceItem = {
  id: string;
  title: string;
  subtitle?: string;
  icon: IconName;
  href: string;
  // Показва броя мисии с свободни места и отметката „Записан“.
  missions?: boolean;
};

type ServiceCategory = {
  id: string;
  title: string;
  items: ServiceItem[];
};

const SERVICES: ServiceCategory[] = [
  {
    id: 'sc1',
    title: 'Моят квартал',
    items: [
      { id: 'si1', title: 'Квартални проекти', subtitle: 'Предложи и следи финансирането', icon: 'bulb-outline', href: '/projects' },
      {
        id: 'si2',
        title: 'Доброволчески мисии',
        subtitle: 'Кратки задачи от банката на Младежкия център',
        icon: 'hand-left-outline',
        href: '/missions',
        missions: true,
      },
      { id: 'si3', title: 'Подай сигнал', subtitle: 'Снимка и описание на проблема', icon: 'warning-outline', href: '/report' },
    ],
  },
  {
    id: 'sc2',
    title: 'Гражданско участие',
    items: [
      { id: 'si4', title: 'Обществени обсъждания', subtitle: 'Коментари и предложения по проекти', icon: 'chatbubbles-outline', href: '/consultations' },
      { id: 'si5', title: 'Анкети', subtitle: 'Кратки въпроси с въздействие', icon: 'checkbox-outline', href: '/polls' },
    ],
  },
  {
    id: 'sc3',
    title: 'Градът',
    items: [
      { id: 'si6', title: 'Транспортна схема', subtitle: 'Спирки и линии в града', icon: 'bus-outline', href: '/transport' },
      { id: 'si7', title: 'Моите производства', subtitle: 'Статус на заявленията', icon: 'folder-open-outline', href: '/docs' },
    ],
  },
];

// Каталогът с услуги: „категории → услуги“.
export default function ServicesScreen() {
  const { token, joinedMissions } = useApp();
  const [openMissions, setOpenMissions] = useState<number | null>(null);

  useEffect(() => {
    if (!token) return;
    apiGet<{ missions: { spots: number; taken: number }[] }>('/api/missions', token)
      .then((r) => setOpenMissions(r.missions.filter((m) => m.spots - m.taken > 0).length))
      .catch(() => setOpenMissions(null));
  }, [token, joinedMissions.length]);

  return (
    <Page>
      <ScreenHeader
        title="Услуги"
        subtitle="Квартални проекти, доброволчески мисии и административни услуги"
      />

      <View className="gap-8">
        {SERVICES.map((category) => (
          <ServiceCategoryBlock key={category.id} category={category} openMissions={openMissions} />
        ))}
      </View>
    </Page>
  );
}

function ServiceCategoryBlock({ category, openMissions }: { category: ServiceCategory; openMissions: number | null }) {
  const { joinedMissions } = useApp();
  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-lg font-semibold text-brand-ink">{category.title}</Text>
      <View className="gap-3 md:flex-row">
        {category.items.map((item) => (
          <LinkRow
            key={item.id}
            item={item}
            badge={item.missions && openMissions !== null ? `${openMissions} мисии` : undefined}
            joined={item.missions ? joinedMissions.length : 0}
          />
        ))}
      </View>
    </View>
  );
}

function LinkRow({ item, badge, joined }: { item: ServiceItem; badge?: string; joined: number }) {
  return (
    <Link href={item.href as never} asChild>
      <Pressable accessibilityRole="link" className="min-w-0 rounded-xl active:opacity-80 md:flex-1">
        <Card className="relative flex-1 p-4 md:min-h-36">
          <View className="flex-row items-start gap-3 pr-7 md:flex-col">
            <IconBadge icon={item.icon} />
            <View className="min-w-0 flex-1 gap-1">
              <Text className="text-base font-semibold text-brand-ink">{item.title}</Text>
              {item.subtitle ? <Text className="text-sm leading-5 text-brand-slate">{item.subtitle}</Text> : null}
              {badge || joined > 0 ? (
                <View className="mt-1 flex-row flex-wrap items-center gap-2">
                  {badge ? <Badge label={badge} tone="primary" /> : null}
                  {joined > 0 ? <Badge label={`Записан (${joined})`} tone="success" /> : null}
                </View>
              ) : null}
            </View>
          </View>
          <View className="absolute right-4 top-4">
            <Ionicons name="arrow-forward-outline" size={18} color="#087443" />
          </View>
        </Card>
      </Pressable>
    </Link>
  );
}