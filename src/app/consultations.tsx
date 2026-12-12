import { useEffect, useState } from 'react';
import { Link } from 'expo-router';
import { Text, View } from 'react-native';
import { Badge } from '../components/ui/badge';
import { Card } from '../components/ui/card';
import { Page } from '../components/page';
import { ScreenHeader } from '../components/screen-header';
import { apiGet } from '../lib/api';
import type { Consultation } from '../lib/data';
import { formatDate } from '../lib/format';

// Обществени обсъждания по проекти — отворени коментари с краен срок.
export default function ConsultationsScreen() {
  const [items, setItems] = useState<Consultation[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiGet<{ consultations: Consultation[] }>('/api/consultations')
      .then((r) => setItems(r.consultations))
      .catch((e: Error) => setError(e.message));
  }, []);

  return (
    <Page>
      <ScreenHeader
        title="Обществени обсъждания"
        subtitle="Коментирайте и предлагайте по проектите в вашия квартал"
      />

      {error ? (
        <Card>
          <Text className="text-base text-brand-ink">{error}</Text>
        </Card>
      ) : null}

      {items !== null && items.length === 0 ? (
        <Card>
          <Text className="text-base text-brand-slate">Няма отворени обсъждания.</Text>
        </Card>
      ) : null}

      {(items ?? []).map((c) => (
        <Card key={c.id} className="gap-3">
          <Text className="text-lg font-semibold text-brand-ink">{c.title}</Text>
          <Text className="text-base leading-6 text-brand-slate">{c.summary}</Text>
          <View className="flex-row flex-wrap items-center gap-2">
            <Badge label={`${c.comments} коментара`} tone="neutral" />
            <Badge label={`до ${formatDate(c.deadline)}`} tone="primary" />
            {c.projectId !== null ? (
              <Link href={`/project/${c.projectId}`} asChild>
                <Badge label="Свързан проект →" tone="primary" />
              </Link>
            ) : null}
          </View>
        </Card>
      ))}

      <Text className="text-center text-xs text-brand-slate">
        В следващата фаза всеки гражданин ще може да коментира с вход с имейл.
      </Text>
    </Page>
  );
}