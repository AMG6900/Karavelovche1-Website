import { Text, View } from 'react-native';
import { Badge } from './ui/badge';
import { Card } from './ui/card';
import { CASE_STATUS_LABEL, type AdminCase, type CaseStatus } from '../lib/data';
import { formatDate } from '../lib/format';

const STEPS = ['Подадено', 'В обработка', 'Решение'];

const STATUS_TONE: Record<CaseStatus, 'neutral' | 'primary' | 'success'> = {
  submitted: 'neutral',
  processing: 'primary',
  decided: 'success',
};

// Карта на производство със статус-етапи.
export function CaseCard({ item }: { item: AdminCase }) {
  return (
    <Card className="gap-3">
      <View className="flex-row items-start justify-between gap-3">
        <Text className="flex-1 text-lg font-semibold text-brand-ink">{item.title}</Text>
        <Badge label={CASE_STATUS_LABEL[item.status]} tone={STATUS_TONE[item.status]} />
      </View>
      <Text className="text-sm text-brand-slate">
        {item.authority} · подадено на {formatDate(item.submitted)}
      </Text>

      <View className="flex-row gap-2" accessibilityLabel={`Етап ${item.step} от ${STEPS.length}`}>
        {STEPS.map((label, i) => {
          const done = i + 1 <= item.step;
          return (
            <View key={label} className="flex-1 gap-1.5">
              <View className={done ? 'h-1.5 rounded-full bg-brand-field' : 'h-1.5 rounded-full bg-brand-border'} />
              <Text className={done ? 'text-xs font-medium text-brand-green' : 'text-xs text-brand-slate'}>
                {label}
              </Text>
            </View>
          );
        })}
      </View>
    </Card>
  );
}