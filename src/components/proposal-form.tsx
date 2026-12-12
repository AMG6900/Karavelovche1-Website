import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Chip } from './chip';
import { Input } from './ui/input';
import { apiSend, type ProposalRules } from '../lib/api';

const backdropStyle = { backgroundColor: 'rgba(11, 15, 19, 0.35)', backdropFilter: 'blur(6px)' } as ViewStyle;
const fillStyle = { position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: 0 };

// Формата за ново предложение. Граничните стойности съвпадат с проверките на сървъра (server/civic.js).
export function ProposalForm({
  token,
  rules,
  onClose,
  onCreated,
}: {
  token: string | null;
  rules: ProposalRules;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [place, setPlace] = useState('');
  const [cost, setCost] = useState('');
  const [beneficiaries, setBeneficiaries] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [categoryOther, setCategoryOther] = useState('');
  const [infoOpen, setInfoOpen] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const costValue = Number(cost);
  const costOk = cost.length > 0 && Number.isInteger(costValue) && costValue >= rules.minCostEur && costValue <= rules.maxCostEur;
  const otherOk = category !== 'Друго' || (categoryOther.trim().length >= 3 && categoryOther.trim().length <= 60);
  const valid =
    title.trim().length >= 10 && title.trim().length <= 120 &&
    description.trim().length >= 50 && description.trim().length <= 2000 &&
    place.trim().length >= 3 && place.trim().length <= 200 &&
    beneficiaries.trim().length >= 5 && beneficiaries.trim().length <= 300 &&
    category !== null && otherOk && costOk && consent;

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      await apiSend('/api/proposals', 'POST', token, {
        title: title.trim(),
        description: description.trim(),
        place: place.trim(),
        beneficiaries: beneficiaries.trim(),
        category,
        categoryOther: category === 'Друго' ? categoryOther.trim() : undefined,
        estimatedCostEur: costValue,
        consent: true,
      });
      onCreated();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Предложението не е изпратено.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={backdropStyle} className="flex-1 items-center justify-center px-4">
        <Pressable accessibilityRole="button" accessibilityLabel="Затвори" onPress={onClose} style={fillStyle} />
        <Card className="w-full max-w-xl p-5">
          <ScrollView style={{ maxHeight: 560 }} contentContainerStyle={{ gap: 12 }} keyboardShouldPersistTaps="handled">
            <Text className="text-lg font-semibold text-brand-ink">Ново предложение за квартален проект</Text>

            <Text className="text-sm font-medium text-brand-slate">Заглавие</Text>
            <Input accessibilityLabel="Заглавие" placeholder="Например: Осветление на алеята" value={title} onChangeText={setTitle} />

            <Text className="text-sm font-medium text-brand-slate">Описание на проекта</Text>
            <Input
              accessibilityLabel="Описание"
              placeholder="Какво предлагате и защо е нужно (поне 50 знака)"
              value={description}
              onChangeText={setDescription}
              multiline
            />

            <Text className="text-sm font-medium text-brand-slate">Място</Text>
            <Input accessibilityLabel="Място" placeholder="Улица, парк или сграда" value={place} onChangeText={setPlace} />

            <Text className="text-sm font-medium text-brand-slate">Категория</Text>
            <View className="flex-row flex-wrap gap-2">
              {rules.categories.map((c) => (
                <Chip key={c} label={c} selected={category === c} onPress={() => setCategory(c)} />
              ))}
            </View>

            {category === 'Друго' ? (
              <>
                <Text className="text-sm font-medium text-brand-slate">Каква е категорията?</Text>
                <Input
                  accessibilityLabel="Категория"
                  placeholder="Напишете категорията (3–60 знака)"
                  value={categoryOther}
                  onChangeText={setCategoryOther}
                />
              </>
            ) : null}

            <Text className="text-sm font-medium text-brand-slate">
              Очаквана стойност, € (от {rules.minCostEur} до {rules.maxCostEur})
            </Text>
            <Input
              accessibilityLabel="Очаквана стойност"
              placeholder="Например: 4300"
              keyboardType="number-pad"
              value={cost}
              onChangeText={(v) => setCost(v.replace(/\D/g, ''))}
            />

            <Text className="text-sm font-medium text-brand-slate">Полза за гражданите</Text>
            <Input
              accessibilityLabel="Полза"
              placeholder="Кой ще ползва проекта"
              value={beneficiaries}
              onChangeText={setBeneficiaries}
            />

            <View className="flex-row items-start gap-3 py-1">
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: consent }}
                onPress={() => setConsent((v) => !v)}
              >
                <Ionicons
                  name={consent ? 'checkmark-circle' : 'ellipse-outline'}
                  size={22}
                  color={consent ? '#008A47' : '#9CA3AF'}
                />
              </Pressable>
              <Text className="flex-1 text-sm text-brand-slate">
                Съгласен съм името ми, квартала и предложението да се показват публично. Данните ми се обработват за
                гражданското участие съгласно{' '}
                <Text
                  accessibilityRole="link"
                  onPress={() => setInfoOpen(true)}
                  className="font-semibold"
                  style={{ color: '#008A47' }}
                >
                  Регламент (ЕС) 2016/679
                </Text>
                .
              </Text>
            </View>

            {error ? <Text accessibilityRole="alert" className="text-sm text-red-700">{error}</Text> : null}

            <View className="flex-row gap-2">
              <Button title="Отказ" variant="ghost" disabled={busy} onPress={onClose} className="px-5" />
              <Button title={busy ? 'Изпращане…' : 'Изпрати предложението'} disabled={!valid || busy} onPress={submit} className="flex-1" />
            </View>
          </ScrollView>
        </Card>

        {infoOpen ? (
          <Modal transparent animationType="fade" visible onRequestClose={() => setInfoOpen(false)}>
            <View style={backdropStyle} className="flex-1 items-center justify-center px-4">
              <Pressable accessibilityRole="button" accessibilityLabel="Затвори" onPress={() => setInfoOpen(false)} style={fillStyle} />
              <Card className="w-full max-w-md gap-3 p-5">
                <Text className="text-lg font-semibold text-brand-ink">Регламент (ЕС) 2016/679 (GDPR)</Text>
                <Text className="text-sm leading-6 text-brand-slate">
                  Регламентът определя как се събират, използват и пазят личните данни в Европейския съюз. Данните се
                  използват само за целта, за която давате съгласие, и се пазят само докато са нужни.
                </Text>
                <Text className="text-sm leading-6 text-brand-slate">
                  Вашите име и квартал се показват към предложението. Контактите ви (имейл и телефон) не се показват
                  публично.
                </Text>
                <Text className="text-sm leading-6 text-brand-slate">
                  Имате право на достъп до данните си и на поправка. Съгласието е нужно, за да се подаде предложение.
                </Text>
                <Button title="Разбрах" onPress={() => setInfoOpen(false)} />
              </Card>
            </View>
          </Modal>
        ) : null}
      </View>
    </Modal>
  );
}
