import { Stack, useLocalSearchParams, router } from 'expo-router';
import { Text, View } from 'react-native';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { Progress } from '../../components/ui/progress';
import { Page } from '../../components/page';
import { MISSIONS, PROJECTS, PROJECT_STATUS_LABEL } from '../../lib/data';
import { formatBgn, formatDate, percent } from '../../lib/format';
import { useApp } from '../../lib/store';

export default function ProjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { joinedMissions } = useApp();
  const project = PROJECTS.find((p) => p.id === id);

  if (!project) {
    return (
      <Page>
        <Card>
          <Text className="text-base text-ink">Проектът не е намерен.</Text>
        </Card>
      </Page>
    );
  }

  const pct = percent(project.funded, project.cost);
  const missions = MISSIONS.filter((m) => project.missionIds.includes(m.id));
  const joinedCount = missions.filter((m) => joinedMissions.includes(m.id)).length;

  return (
    <>
      <Stack.Screen options={{ title: project.title }} />
      <Page>
        <Card className="gap-4">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-sm text-muted">{project.place}</Text>
            <Badge label={PROJECT_STATUS_LABEL[project.status]} tone="primary" />
          </View>
          <Text className="text-xl font-bold text-ink">{project.title}</Text>
          <Text className="text-base leading-6 text-muted">{project.description}</Text>
        </Card>

        <Card className="gap-3">
          <Text className="text-base font-semibold text-ink">Финансиране</Text>
          <Progress value={pct} accessibilityLabel={`Финансиране ${pct}%`} />
          <View className="flex-row justify-between">
            <Text className="text-sm text-muted">Събрани {formatBgn(project.funded)}</Text>
            <Text className="text-sm text-muted">Цена {formatBgn(project.cost)}</Text>
          </View>
          <View className="mt-1 flex-row gap-3 border-t border-border pt-3">
            <View className="flex-1">
              <Text className="text-xs text-muted">Срок</Text>
              <Text className="text-base font-medium text-ink">{formatDate(project.deadline)}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-xs text-muted">Подкрепи</Text>
              <Text className="text-base font-medium text-ink">{project.votes} жители</Text>
            </View>
          </View>
        </Card>

        <Card className="gap-2">
          <Text className="text-base font-semibold text-ink">Достъп с транспорт</Text>
          {project.transport.map((line) => (
            <Text key={line} className="text-base text-muted">
              • {line}
            </Text>
          ))}
        </Card>

        <Card className="gap-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-base font-semibold text-ink">Доброволчески мисии</Text>
            <Text className="text-sm text-muted">
              {joinedCount} от {missions.length} записани
            </Text>
          </View>
          {missions.length === 0 ? (
            <Text className="text-base text-muted">За този проект още няма мисии.</Text>
          ) : (
            <Button variant="outline" title="Виж мисиите" onPress={() => router.push('/missions')} />
          )}
        </Card>
      </Page>
    </>
  );
}
