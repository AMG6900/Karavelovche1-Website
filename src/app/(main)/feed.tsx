import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Badge } from '../../components/ui/badge';
import { Card } from '../../components/ui/card';
import { Chip } from '../../components/chip';
import { Page } from '../../components/page';
import { ScreenHeader } from '../../components/screen-header';
import { apiGet, apiSend } from '../../lib/api';
import type { FeedItem, TopicId } from '../../lib/data';
import { formatDate } from '../../lib/format';
import { useApp } from '../../lib/store';

// „Лента“: новини, съобщения и известия по теми. Списъкът идва от базата, филтриран по избраните теми.
export default function FeedScreen() {
  const { token, topics: selected, topicCatalog } = useApp();
  const [filter, setFilter] = useState<TopicId | 'all'>('all');
  const [items, setItems] = useState<FeedItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedKey = selected.join(',');
  useEffect(() => {
    if (!token) return;
    apiGet<{ items: FeedItem[] }>('/api/feed', token)
      .then((r) => {
        setItems(r.items);
        // Известията се отбелязват като прочетени след показването им.
        if (r.items.some((i) => i.unread)) void apiSend('/api/notifications/read', 'POST', token, {}).catch(() => {});
      })
      .catch((e: Error) => setError(e.message));
  }, [token, selectedKey]);

  const visible = (items ?? []).filter((item) => filter === 'all' || item.topic === filter);

  const topicLabel = (id: TopicId) => topicCatalog.find((t) => t.id === id)?.label ?? id;

  return (
    <Page>
      <ScreenHeader title="Лента" subtitle="Новини и известия по избраните от вас теми" />

      <View className="flex-row flex-wrap gap-2" accessibilityLabel="Филтър по тема">
        <Chip label="Всички" selected={filter === 'all'} onPress={() => setFilter('all')} />
        {topicCatalog.filter((t) => selected.includes(t.id)).map((t) => (
          <Chip key={t.id} label={t.label} selected={filter === t.id} onPress={() => setFilter(t.id)} />
        ))}
      </View>

      {error ? (
        <Card>
          <Text className="text-base text-brand-ink">{error}</Text>
        </Card>
      ) : null}

      {items !== null && visible.length === 0 ? (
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
              <View className="flex-row items-center gap-2">
                <Badge label={topicLabel(item.topic)} tone="primary" />
                {item.unread ? <Badge label="Ново" tone="success" /> : null}
              </View>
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