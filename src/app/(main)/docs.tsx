import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Card } from '../../components/ui/card';
import { Page } from '../../components/page';
import { ScreenHeader } from '../../components/screen-header';
import { CaseCard } from '../../components/case-card';
import { apiGet } from '../../lib/api';
import type { AdminCase } from '../../lib/data';
import { useApp } from '../../lib/store';

// „Документи“: статус на административните производства на гражданина.
export default function DocsScreen() {
  const { token } = useApp();
  const [cases, setCases] = useState<AdminCase[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    apiGet<{ cases: AdminCase[] }>('/api/cases', token)
      .then((r) => setCases(r.cases))
      .catch((e: Error) => setError(e.message));
  }, [token]);

  return (
    <Page>
      <ScreenHeader
        title="Моите производства"
        subtitle="Статус на заявленията от Центъра за административни услуги"
      />

      {error ? (
        <Card>
          <Text className="text-base text-brand-ink">{error}</Text>
        </Card>
      ) : null}

      {cases !== null && cases.length === 0 ? (
        <Card>
          <Text className="text-base text-brand-slate">Нямате регистрирани производства.</Text>
        </Card>
      ) : null}

      <View className="gap-3">
        {(cases ?? []).map((item) => (
          <CaseCard key={item.id} item={item} />
        ))}
      </View>

      <Text className="text-center text-xs text-brand-slate">
        Статусът се въвежда от администрацията. Директната връзка с egov.bg изисква споразумение с администрацията.
      </Text>
    </Page>
  );
}