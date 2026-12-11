import { useState } from 'react';
import { Text, View } from 'react-native';
import { Badge } from '../../components/ui/badge';
import { Card } from '../../components/ui/card';
import { Chip } from '../../components/chip';
import { Page } from '../../components/page';
import { ScreenHeader } from '../../components/screen-header';
import { FEED, TOPICS, type TopicId } from '../../lib/data';
import { formatDate } from '../../lib/format';
import { useApp } from '../../lib/store';

// „Лента“: новини, съобщения и известия по теми.
export default function FeedScreen() {
  const { topics: selected } = useApp();
  const [filter, setFilter] = useState<TopicId | 'all'>('all');

  const visible = FEED.filter(
    (item) => selected.includes(item.topic) && (filter === 'all' || item.topic === filter),
  );

  const topicLabel = (id: TopicId) => TOPICS.find((t) => t.id === id)?.label ?? id;

  return (
    <Page>
      <ScreenHeader title="Лента" subtitle="Новини и известия по избраните от вас теми" />

      <View className="flex-row flex-wrap gap-2" accessibilityLabel="Филтър по тема">
        <Chip label="Всички" selected={filter === 'all'} onPress={() => setFilter('all')} />
        {TOPICS.filter((t) => selected.includes(t.id)).map((t) => (
          <Chip key={t.id} label={t.label} selected={filter === t.id} onPress={() => setFilter(t.id)} />
        ))}
      </View>

      {visible.length === 0 ? (
        <Card>
          <Text className="text-base text-brand-slate">
            Няма известия по избраните теми. Може да ги промените в „Меню → Теми на известията“.
          </Text>
        </Card>
      ) : null}

      <View className="gap-3">
        {visible.map((item) => (
          <Card key={item.id} className="gap-2">
            <View className="flex-row items-center justify-between gap-2">
              <Badge label={topicLabel(item.topic)} tone="primary" />
              <Text className="text-sm text-brand-slate">{formatDate(item.date).replace(' г.', '')}</Text>
            </View>
            <Text className="text-lg font-semibold text-brand-ink">{item.title}</Text>
            <Text className="text-base leading-6 text-brand-slate">{item.summary}</Text>
          </Card>
        ))}
      </View>
    </Page>
  );
}