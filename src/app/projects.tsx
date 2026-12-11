import { Link } from 'expo-router';
import { Text, View } from 'react-native';
import { Badge } from '../components/ui/badge';
import { Card } from '../components/ui/card';
import { Progress } from '../components/ui/progress';
import { Page } from '../components/page';
import { ScreenHeader } from '../components/screen-header';
import { PROJECTS, PROJECT_STATUS_LABEL, type ProjectStatus } from '../lib/data';
import { formatBgn, percent } from '../lib/format';

const STATUS_TONE: Record<ProjectStatus, 'neutral' | 'primary' | 'success' | 'warning'> = {
  voting: 'warning',
  funded: 'primary',
  in_progress: 'primary',
  done: 'success',
};

export default function ProjectsScreen() {
  return (
    <Page>
      <ScreenHeader
        title="Квартални проекти"
        subtitle="Всеки проект има цена, срок и видим път на финансиране"
      />

      {PROJECTS.map((project) => {
        const pct = percent(project.funded, project.cost);
        return (
          <Link key={project.id} href={`/project/${project.id}`} asChild>
            <Card className="gap-3 active:opacity-90" accessibilityRole="link">
              <Text className="text-lg font-semibold text-brand-ink">{project.title}</Text>
              <Text className="text-sm text-brand-slate">{project.place}</Text>
              <Badge label={PROJECT_STATUS_LABEL[project.status]} tone={STATUS_TONE[project.status]} />
              <View className="gap-1.5">
                <Progress value={pct} accessibilityLabel={`Финансиране ${pct}%`} />
                <View className="flex-row justify-between">
                  <Text className="text-sm text-brand-slate">
                    {formatBgn(project.funded)} от {formatBgn(project.cost)}
                  </Text>
                  <Text className="text-sm font-medium text-brand-ink">{pct}%</Text>
                </View>
              </View>
            </Card>
          </Link>
        );
      })}
    </Page>
  );
}