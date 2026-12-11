import { Text, View } from 'react-native';
import { Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Badge } from '../../components/ui/badge';
import { IconBadge } from '../../components/icon-badge';
import { Page } from '../../components/page';
import { ScreenHeader } from '../../components/screen-header';
import { SERVICES, type ServiceCategory, type ServiceItem } from '../../lib/data';
import { useApp } from '../../lib/store';

type IconName = ComponentProps<typeof Ionicons>['name'];

// Каталогът с услуги: „категории → услуги“.
export default function ServicesScreen() {
  return (
    <Page>
      <ScreenHeader
        title="Услуги"
        subtitle="Квартални проекти, доброволчески мисии и административни услуги"
      />

      <View className="gap-6">
        {SERVICES.map((category) => (
          <ServiceCategoryBlock key={category.id} category={category} />
        ))}
      </View>
    </Page>
  );
}

function ServiceCategoryBlock({ category }: { category: ServiceCategory }) {
  const { joinedMissions } = useApp();
  return (
    <View className="gap-3">
      <Text className="text-lg font-bold text-brand-ink">{category.title}</Text>
      <View className="gap-2.5">
        {category.items.map((item) => {
          const joined = item.missionId ? joinedMissions.includes(item.missionId) : false;
          return <LinkRow key={item.id} item={item} joined={joined} />;
        })}
      </View>
    </View>
  );
}

function LinkRow({ item, joined }: { item: ServiceItem; joined: boolean }) {
  return (
    <Link href={item.href as never} asChild>
      <View className="flex-row items-center gap-3 rounded-lg border border-brand-border bg-white px-4 py-3 active:opacity-70">
        <IconBadge icon={item.icon as IconName} />
        <View className="flex-1 gap-0.5">
          <Text className="text-base font-semibold text-brand-ink">{item.title}</Text>
          {item.subtitle ? <Text className="text-sm text-brand-slate">{item.subtitle}</Text> : null}
        </View>
        <View className="flex-row items-center gap-2">
          {item.badge ? <Badge label={item.badge} tone="primary" /> : null}
          {joined ? <Badge label="✓ Записан" tone="success" /> : null}
        </View>
      </View>
    </Link>
  );
}