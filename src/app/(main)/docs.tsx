import { Text, View } from 'react-native';
import { Card } from '../../components/ui/card';
import { Page } from '../../components/page';
import { ScreenHeader } from '../../components/screen-header';
import { CaseCard } from '../../components/case-card';
import { CASES } from '../../lib/data';

// „Документи“: статус на административните производства на гражданина.
// Тук това са административните производства – статус на заявленията.
export default function DocsScreen() {
  return (
    <Page>
      <ScreenHeader
        title="Моите производства"
        subtitle="Статус на заявленията от Центъра за административни услуги"
      />

      <View className="gap-3">
        {CASES.map((item) => (
          <CaseCard key={item.id} item={item} />
        ))}
      </View>

      <Text className="text-center text-xs text-brand-slate">
        Данните са демонстрационни. Директната връзка с egov.bg изисква споразумение с администрацията.
      </Text>
    </Page>
  );
}