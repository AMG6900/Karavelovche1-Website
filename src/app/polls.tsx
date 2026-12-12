import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Page } from '../components/page';
import { ScreenHeader } from '../components/screen-header';
import { apiGet, apiSend } from '../lib/api';
import type { Poll } from '../lib/data';
import { formatDate } from '../lib/format';
import { useApp } from '../lib/store';

// Анкети: един избор на въпрос, с краен срок и брой гласували.
export default function PollsScreen() {
  const { token } = useApp();
  const [polls, setPolls] = useState<Poll[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    apiGet<{ polls: Poll[] }>('/api/polls', token)
      .then((r) => setPolls(r.polls))
      .catch((e: Error) => setError(e.message));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <Page>
      <ScreenHeader
        title="Анкети"
        subtitle="Кратки въпроси — резултатите се публикуват в края на периода"
      />

      {error ? (
        <Card>
          <Text className="text-base text-brand-ink">{error}</Text>
        </Card>
      ) : null}

      {(polls ?? []).map((poll) => (
        <PollCard key={poll.id} poll={poll} onVoted={load} />
      ))}
    </Page>
  );
}

function PollCard({ poll, onVoted }: { poll: Poll; onVoted: () => Promise<void> }) {
  const { token } = useApp();
  const [choice, setChoice] = useState<number | null>(poll.myOptionId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const voted = poll.myOptionId !== null;

  const vote = async () => {
    if (choice === null || busy) return;
    setBusy(true);
    setError(null);
    try {
      await apiSend(`/api/polls/${poll.id}/vote`, 'POST', token, { optionId: choice });
      await onVoted();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Грешка при гласуването.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="flex-1 text-lg font-semibold text-brand-ink">{poll.title}</Text>
        <Badge label={`до ${formatDate(poll.endsAt)}`} tone="neutral" />
      </View>
      <Text className="text-base text-brand-slate">{poll.question}</Text>

      <View className="gap-2">
        {poll.options.map((option) => (
          <Pressable
            key={option.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: choice === option.id }}
            disabled={voted || !poll.open}
            onPress={() => setChoice(option.id)}
            className={
              choice === option.id
                ? 'rounded-lg bg-brand-green px-3.5 py-2.5'
                : 'rounded-lg border border-brand-border bg-white px-3.5 py-2.5'
            }
          >
            <Text className={choice === option.id ? 'text-base font-medium text-white' : 'text-base text-brand-slate'}>
              {option.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {error ? <Text className="text-sm text-red-700">{error}</Text> : null}

      <View className="flex-row items-center justify-between">
        <Text className="text-xs text-brand-slate">{poll.voted} гласували</Text>
        <Button
          title={voted ? 'Гласувано ✓' : poll.open ? (busy ? 'Запис…' : 'Гласувай') : 'Анкетата е затворена'}
          variant={voted ? 'outline' : 'default'}
          disabled={choice === null || voted || !poll.open || busy}
          onPress={vote}
          className="px-6"
        />
      </View>
    </Card>
  );
}