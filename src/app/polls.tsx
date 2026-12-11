import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Page } from '../components/page';
import { ScreenHeader } from '../components/screen-header';
import { POLLS, type Poll } from '../lib/data';
import { formatDate } from '../lib/format';

// Анкети: един избор на въпрос, с краен срок и брой гласували.
export default function PollsScreen() {
  return (
    <Page>
      <ScreenHeader
        title="Анкети"
        subtitle="Кратки въпроси — резултатите се публикуват в края на периода"
      />

      {POLLS.map((poll) => (
        <PollCard key={poll.id} poll={poll} />
      ))}
    </Page>
  );
}

function PollCard({ poll }: { poll: Poll }) {
  const [choice, setChoice] = useState<number | null>(null);
  const [voted, setVoted] = useState(false);

  return (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="flex-1 text-lg font-semibold text-brand-ink">{poll.title}</Text>
        <Badge label={`до ${formatDate(poll.endsAt)}`} tone="neutral" />
      </View>
      <Text className="text-base text-brand-slate">{poll.question}</Text>

      <View className="gap-2">
        {poll.options.map((option, i) => (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ selected: choice === i }}
            onPress={() => setChoice(i)}
            className={
              choice === i
                ? 'rounded-lg bg-brand-green px-3.5 py-2.5'
                : 'rounded-lg border border-brand-border bg-white px-3.5 py-2.5'
            }
          >
            <Text className={choice === i ? 'text-base font-medium text-white' : 'text-base text-brand-slate'}>
              {option}
            </Text>
          </Pressable>
        ))}
      </View>

      <View className="flex-row items-center justify-between">
        <Text className="text-xs text-brand-slate">{poll.voted ?? 0} гласували</Text>
        <Button
          title={voted ? 'Гласувано ✓' : 'Гласувай'}
          variant={voted ? 'outline' : 'default'}
          disabled={choice === null || voted}
          onPress={() => setVoted(true)}
          className="px-6"
        />
      </View>
    </Card>
  );
}