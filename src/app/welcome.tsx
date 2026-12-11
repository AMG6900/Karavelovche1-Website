import { useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Redirect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { clsx } from 'clsx';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { CITIES } from '../lib/data';
import { isValidContact, normalizeContact } from '../lib/contact';
import { useApp } from '../lib/store';

const LOGO = require('../../assets/logo-horizontal.png');

const STEPS = ['Контакт', 'Имена', 'Град'] as const;

// Регистрация в три стъпки: имейл или телефон → две имена → град. Данните се записват в базата.
export default function WelcomeScreen() {
  const { profile, ready, saveProfile } = useApp();
  const { width } = useWindowDimensions();
  const [step, setStep] = useState(0);
  const [contact, setContact] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [city, setCity] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (ready && profile) return <Redirect href="/services" />;

  const compact = width < 500;

  const canNext =
    step === 0
      ? isValidContact(contact)
      : step === 1
        ? firstName.trim().length >= 2 && lastName.trim().length >= 2
        : city !== null;

  const next = async () => {
    if (!canNext || busy) return;
    if (step < STEPS.length - 1) {
      setError(null);
      setStep(step + 1);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await saveProfile({
        contact: normalizeContact(contact),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        city: city as string,
      });
      router.replace('/services');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Грешка при записа.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView className="flex-1 bg-brand-neutral" contentContainerClassName="items-center px-4 py-10">
      <View className="w-full max-w-xl gap-7">
        <Image
          source={LOGO}
          accessibilityLabel="е-Град"
          resizeMode="contain"
          style={{ width: compact ? 220 : 280, height: compact ? 66 : 84, alignSelf: 'center' }}
        />

        <View className="flex-row items-center gap-2" accessibilityLabel={`Стъпка ${step + 1} от ${STEPS.length}`}>
          {STEPS.map((label, i) => (
            <View key={label} className="flex-1 gap-1.5">
              <View className={clsx('h-1.5 rounded-full', i <= step ? 'bg-brand-green' : 'bg-brand-border')} />
              <Text className={clsx('text-xs', i <= step ? 'font-medium text-brand-green' : 'text-brand-slate')}>
                {label}
              </Text>
            </View>
          ))}
        </View>

        {step === 0 ? (
          <Section title="Имейл или телефон" hint="Ще ви изпратим код за потвърждение.">
            <Input
              accessibilityLabel="Имейл или телефон"
              placeholder="имейл или телефон"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              value={contact}
              onChangeText={setContact}
              onSubmitEditing={next}
            />
            {contact.length > 0 && !isValidContact(contact) ? (
              <Text className="px-2 text-sm text-red-700">Въведете валиден имейл или телефон.</Text>
            ) : null}
          </Section>
        ) : null}

        {step === 1 ? (
          <Section title="Имена" hint="Собствено име и фамилия, както са в документа ви.">
            <Input
              accessibilityLabel="Собствено име"
              placeholder="Собствено име"
              autoComplete="given-name"
              value={firstName}
              onChangeText={setFirstName}
            />
            <Input
              accessibilityLabel="Фамилия"
              placeholder="Фамилия"
              autoComplete="family-name"
              value={lastName}
              onChangeText={setLastName}
              onSubmitEditing={next}
            />
          </Section>
        ) : null}

        {step === 2 ? (
          <Section title="Град" hint="Изберете града, в който живеете.">
            <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
              {CITIES.map((c) => {
                const on = city === c;
                return (
                  <Pressable
                    key={c}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => setCity(c)}
                    className={clsx(
                      'rounded-full px-4 py-2.5',
                      on ? 'bg-brand-green' : 'bg-brand-field active:bg-brand-border',
                    )}
                  >
                    <Text className={clsx('text-sm font-medium', on ? 'text-white' : 'text-brand-ink')}>{c}</Text>
                  </Pressable>
                );
              })}
            </View>
          </Section>
        ) : null}

        {error ? (
          <View className="rounded-3xl bg-red-50 px-5 py-3">
            <Text className="text-sm text-red-700">{error}</Text>
          </View>
        ) : null}

        <View className="flex-row items-center gap-3">
          {step > 0 ? (
            <Button title="Назад" variant="ghost" onPress={() => setStep(step - 1)} className="px-5" />
          ) : null}
          <Button
            title={busy ? 'Записване…' : step === STEPS.length - 1 ? 'Започни' : 'Напред'}
            disabled={!canNext || busy}
            onPress={next}
            className="flex-1"
          />
        </View>

        <View className="flex-row items-center gap-2 px-2">
          <Ionicons name="shield-checkmark-outline" size={16} color="#008A47" />
          <Text className="flex-1 text-xs text-brand-slate">
            Данните се ползват само за профила ви. Можете да излезете от акаунта си в „Профил“.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <View className="gap-3 rounded-3xl bg-white p-5">
      <View className="gap-1">
        <Text className="text-xl font-bold text-brand-ink" accessibilityRole="header">
          {title}
        </Text>
        <Text className="text-sm text-brand-slate">{hint}</Text>
      </View>
      <View className="gap-3">{children}</View>
    </View>
  );
}
