import { useEffect, useState } from 'react';
import { Link } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Progress } from '../components/ui/progress';
import { Page } from '../components/page';
import { ProposalForm } from '../components/proposal-form';
import { ScreenHeader } from '../components/screen-header';
import { apiGet, apiSend, PROPOSAL_STATUS_LABEL, type Proposal, type ProposalRules } from '../lib/api';
import { PROJECT_STATUS_LABEL, type Project, type ProjectStatus } from '../lib/data';
import { formatEur, percent } from '../lib/format';
import { useApp } from '../lib/store';

const STATUS_TONE: Record<ProjectStatus, 'neutral' | 'primary' | 'success' | 'warning'> = {
  voting: 'warning',
  funded: 'primary',
  in_progress: 'primary',
  done: 'success',
};

// Раздел в стил на държавните сайтове: черен текст, подчертан активният, зелено при задържане.
function TabLink({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className={active ? 'border-b-2 border-brand-green pb-2' : 'pb-2'}
    >
      <Text className={active ? 'text-base font-bold text-brand-green' : 'text-base text-brand-ink hover:text-brand-green active:text-brand-green'}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function ProjectsScreen() {
  const { token, profile } = useApp();
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rules, setRules] = useState<ProposalRules | null>(null);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [tab, setTab] = useState<'proposals' | 'projects'>('proposals');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadProjects = () =>
    apiGet<{ projects: Project[] }>('/api/projects', token)
      .then((r) => setProjects(r.projects))
      .catch((e: Error) => setError(e.message));

  // Подписване или гласуване. След успех списъкът се презарежда.
  const act = async (key: string, path: string, reload: () => Promise<void>) => {
    setBusyId(key);
    setActionError(null);
    try {
      await apiSend(path, 'POST', token, {});
      await reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Действието не е успешно.');
    } finally {
      setBusyId(null);
    }
  };

  useEffect(() => {
    void loadProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    apiGet<ProposalRules>('/api/proposal-rules')
      .then(setRules)
      .catch(() => setRules(null));
  }, []);

  const loadProposals = () =>
    apiGet<{ proposals: Proposal[] }>('/api/proposals', token)
      .then((r) => setProposals(r.proposals))
      .catch(() => setProposals([]));

  useEffect(() => {
    if (token) void loadProposals();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <Page>
      <ScreenHeader
        title="Квартални проекти"
        subtitle="Всеки проект има цена, срок и видим път на финансиране"
      />

      <View className="flex-row items-end justify-between border-b border-brand-border">
        <View className="flex-row gap-6">
          <TabLink label="Предложения" active={tab === 'proposals'} onPress={() => setTab('proposals')} />
          <TabLink label="Проекти" active={tab === 'projects'} onPress={() => setTab('projects')} />
        </View>
        {tab === 'proposals' && profile?.neighborhoodId && rules ? (
          <Pressable accessibilityRole="button" onPress={() => setFormOpen(true)} className="pb-2">
            <Text className="text-base font-semibold text-brand-ink hover:text-brand-green active:text-brand-green">
              + Ново предложение
            </Text>
          </Pressable>
        ) : null}
      </View>

      {actionError ? <Text accessibilityRole="alert" className="text-sm text-red-700">{actionError}</Text> : null}

      {error ? (
        <Card>
          <Text className="text-base text-brand-ink">{error}</Text>
        </Card>
      ) : null}

      {tab === 'proposals' ? (<>
      {!profile?.neighborhoodId ? (
        <Text className="text-sm text-brand-slate">Изберете квартал в профила си, за да подадете предложение.</Text>
      ) : null}

      {proposals.length > 0 ? (
        <View className="gap-3">
          
          {proposals.map((p) => {
            const key = `p${p.id}`;
            return (
              <Card key={p.id} className="gap-2">
                <View className="flex-row items-start justify-between gap-2">
                  <Text className="flex-1 text-base font-semibold text-brand-ink">{p.title}</Text>
                  <Badge label={PROPOSAL_STATUS_LABEL[p.status]} tone="primary" />
                </View>
                <Text className="text-sm text-brand-slate">
                  {p.place} · {p.category === 'Друго' && p.categoryOther ? p.categoryOther : p.category} · {formatEur(p.cost)}
                </Text>
                {p.status === 'signatures' ? (
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-sm text-brand-slate">Подписи: {p.signatures} от {p.threshold}</Text>
                    <Button
                      title={p.signed ? 'Подписано ✓' : busyId === key ? 'Запис…' : 'Подпиши'}
                      variant={p.signed ? 'outline' : 'default'}
                      disabled={p.signed || busyId !== null}
                      onPress={() => void act(key, `/api/proposals/${p.id}/sign`, async () => { await loadProposals(); })}
                      className="px-5"
                    />
                  </View>
                ) : null}
                {p.status === 'rejected' && p.decisionNote ? (
                  <Text className="text-sm text-red-700">Причина: {p.decisionNote}</Text>
                ) : null}
              </Card>
            );
          })}
        </View>
      ) : null}
      {proposals.length === 0 ? (
        <Card>
          <Text className="text-base text-brand-slate">Все още няма предложения в квартала.</Text>
        </Card>
      ) : null}
      </>) : null}

      {tab === 'projects' && projects !== null && projects.length === 0 ? (
        <Card>
          <Text className="text-base text-brand-slate">Все още няма проекти.</Text>
        </Card>
      ) : null}

      {tab === 'projects' ? (projects ?? []).map((project) => {
        const pct = percent(project.funded, project.cost);
        const key = `j${project.id}`;
        return (
          <View key={project.id} className="gap-2">
            <Link href={`/project/${project.id}`} asChild>
              <Card className="gap-3 active:opacity-90" accessibilityRole="link">
                <Text className="text-lg font-semibold text-brand-ink">{project.title}</Text>
                <Text className="text-sm text-brand-slate">{project.place}</Text>
                <Badge label={PROJECT_STATUS_LABEL[project.status]} tone={STATUS_TONE[project.status]} />
                <View className="gap-1.5">
                  <Progress value={pct} accessibilityLabel={`Финансиране ${pct}%`} />
                  <View className="flex-row justify-between">
                    <Text className="text-sm text-brand-slate">
                      {formatEur(project.funded)} от {formatEur(project.cost)}
                    </Text>
                    <Text className="text-sm font-medium text-brand-ink">{pct}%</Text>
                  </View>
                </View>
              </Card>
            </Link>
            {project.status === 'voting' ? (
              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-sm text-brand-slate">Гласове: {project.votes}</Text>
                <Button
                  title={project.voted ? 'Гласувано ✓' : busyId === key ? 'Запис…' : 'Гласувай'}
                  variant={project.voted ? 'outline' : 'default'}
                  disabled={!project.votable || project.voted || busyId !== null}
                  onPress={() => void act(key, `/api/projects/${project.id}/vote`, loadProjects)}
                  className="px-6"
                />
              </View>
            ) : null}
          </View>
        );
      }) : null}
      {formOpen && rules ? (
        <ProposalForm
          token={token}
          rules={rules}
          onClose={() => setFormOpen(false)}
          onCreated={() => {
            setFormOpen(false);
            void loadProposals();
          }}
        />
      ) : null}
    </Page>
  );
}