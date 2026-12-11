import { Link } from 'expo-router';
import { Text, View } from 'react-native';
import { Badge } from '../components/ui/badge';
import { Card } from '../components/ui/card';
import { Page } from '../components/page';
import { ScreenHeader } from '../components/screen-header';
import { CONSULTATIONS } from '../lib/data';
import { formatDate } from '../lib/format';

// Обществени обсъждания по проекти — отворени коментари с краен срок.
export default function ConsultationsScreen() {
  return (
    <Page>
      <ScreenHeader
        title="Обществени обсъждания"
        subtitle="Коментирайте и предлагайте по проектите в вашия квартал"
      />

      {CONSULTATIONS.map((c) => (
        <Card key={c.id} className="gap-3">
          <Text className="text-lg font-semibold text-brand-ink">{c.title}</Text>
          <Text className="text-base leading-6 text-brand-slate">{c.summary}</Text>
          <View className="flex-row flex-wrap items-center gap-2">
            <Badge label={`${c.comments} коментара`} tone="neutral" />
            <Badge label={`до ${formatDate(c.deadline)}`} tone="primary" />
            {c.projectId ? (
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