import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { BrandMark } from '../components/brand-mark';
import { Card } from '../components/ui/card';
import { DropdownPanel, type Measurable } from '../components/dropdown-panel';
import { Redirect, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { clsx } from 'clsx';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { isValidContact, normalizeContact } from '../lib/contact';
import { fetchNeighborhoods, type Neighborhood } from '../lib/api';
import { COUNTRIES, DEFAULT_COUNTRY_CODE, flagOf, type Country } from '../lib/countries';
import { fetchCities, type City } from '../lib/transit';
import { useApp } from '../lib/store';
import { validPassword } from '../lib/password';

const STEPS = ['Контакт', 'Имена', 'Град', 'Квартал'] as const;
const DEFAULT_COUNTRY = COUNTRIES.find((c) => c.code === DEFAULT_COUNTRY_CODE) ?? COUNTRIES[0];

type ContactType = 'email' | 'phone';
const CONTACT_OPTIONS: { value: ContactType; label: string }[] = [
  { value: 'email', label: 'Имейл' },
  { value: 'phone', label: 'Телефонен номер' },
];

// Вход с имейл или телефон и парола; регистрация в четири стъпки: контакт и парола → имена → град → квартал.
export default function WelcomeScreen() {
  const { profile, ready, saveProfile, signIn } = useApp();
  const { width } = useWindowDimensions();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [step, setStep] = useState(0);
  const [contactType, setContactType] = useState<ContactType>('email');
  const [contactMenuOpen, setContactMenuOpen] = useState(false);
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [countryMenuOpen, setCountryMenuOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [city, setCity] = useState<City | null>(null);
  const [neighborhood, setNeighborhood] = useState<Neighborhood | null>(null);
  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[] | null>(null);
  const [neighborhoodQuery, setNeighborhoodQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cities, setCities] = useState<City[] | null>(null);
  const contactAnchor = useRef<Measurable | null>(null);
  const countryAnchor = useRef<Measurable | null>(null);

  // Градовете идват от базата (импортирани от транспортния източник).
  useEffect(() => {
    fetchCities()
      .then(setCities)
      .catch(() => setCities(null));
  }, []);

  const cityId = city?.id ?? null;
  // Кварталите се зареждат според избрания град.
  useEffect(() => {
    setNeighborhood(null);
    setNeighborhoods(null);
    if (!cityId) return;
    fetchNeighborhoods(cityId)
      .then((r) => setNeighborhoods(r.neighborhoods))
      .catch(() => setNeighborhoods([]));
  }, [cityId]);

  if (ready && profile) return <Redirect href="/services" />;

  const isLogin = mode === 'login';
  const wide = width >= 820;
  const contact = contactType === 'email' ? email : `+${country.dial}${phone.replace(/\D/g, '')}`;
  const contactOk = isValidContact(contact);

  const canNext = step === 0
    ? contactOk && password.length > 0 && (isLogin || (validPassword(password) && password === confirmation))
    : step === 1
      ? firstName.trim().length >= 2 && lastName.trim().length >= 2
      : step === 2
        ? city !== null
        : neighborhood !== null;

  const switchMode = () => {
    setMode(isLogin ? 'register' : 'login');
    setStep(0);
    setError(null);
    setPassword('');
    setConfirmation('');
    setShowPassword(false);
  };

  const next = async () => {
    if (!canNext || busy) return;
    if (!isLogin && step < STEPS.length - 1) {
      setError(null);
      setStep(step + 1);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (isLogin) {
        await signIn({ contact: normalizeContact(contact), password, remember });
      } else {
        await saveProfile({
          contact: normalizeContact(contact),
          password,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          city: city!.name,
          neighborhoodId: neighborhood!.id,
          remember,
        });
      }
      setPassword('');
      setConfirmation('');
      router.replace('/services');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Грешка при записа.');
    } finally {
      setBusy(false);
    }
  };

  const passwordField = (
    accessibilityLabel: string,
    placeholder: string,
    value: string,
    onChangeText: (v: string) => void,
    autoComplete: 'current-password' | 'new-password',
    onSubmitEditing?: () => void,
  ) => (
    <View>
      <Input
        accessibilityLabel={accessibilityLabel}
        placeholder={placeholder}
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={!showPassword}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete={autoComplete}
        textContentType={isLogin ? 'password' : 'newPassword'}
        onSubmitEditing={onSubmitEditing}
        className="pr-14"
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={showPassword ? 'Скрий паролата' : 'Покажи паролата'}
        onPress={() => setShowPassword((v) => !v)}
        className="absolute bottom-0 right-4 top-0 justify-center"
      >
        <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color="#6B7280" />
      </Pressable>
    </View>
  );

  return (
    <ScrollView
      className="flex-1 bg-brand-neutral"
      contentContainerClassName="min-h-full items-center justify-center px-4 py-6 sm:px-8 sm:py-12"
      keyboardShouldPersistTaps="handled"
    >
      <View className={clsx('w-full items-stretch gap-4', wide ? 'max-w-5xl flex-row gap-5' : 'max-w-xl')}>
        {wide ? <WelcomeIntro /> : <View className="px-1 pb-1"><BrandMark /></View>}
        <Card className="min-w-0 flex-1 gap-5 p-5 sm:p-8">
          {!isLogin ? <View className="flex-row items-center gap-2" accessibilityLabel={`Стъпка ${step + 1} от ${STEPS.length}`}>
            {STEPS.map((label, i) => (
              <View key={label} className="flex-1 gap-1.5">
                <View className={clsx('h-1.5 rounded-full', i <= step ? 'bg-brand-green' : 'bg-brand-border')} />
                <Text className={clsx('text-center text-xs', i <= step ? 'font-medium text-brand-green' : 'text-brand-slate')}>
                  {label}
                </Text>
              </View>
            ))}
          </View> : null}

          {step === 0 ? (
            <Section title={isLogin ? 'Вход в профила' : 'Създайте профил'}
              hint={isLogin ? 'Въведете имейла или телефона и паролата си.' : 'Използвайте поне 12 знака за паролата.'}>
              <View className="gap-2">
                <Text className="text-sm font-medium text-brand-slate">Метод за вход</Text>
                <View ref={(node) => { contactAnchor.current = node; }} collapsable={false}>
                <Pressable
                  accessibilityRole="combobox"
                  accessibilityLabel="Метод за вход"
                  accessibilityState={{ expanded: contactMenuOpen }}
                  onPress={() => setContactMenuOpen((v) => !v)}
                  className="h-12 flex-row items-center justify-between rounded-lg border border-input bg-white px-5"
                >
                  <Text className="text-base text-brand-ink">{CONTACT_OPTIONS.find((o) => o.value === contactType)?.label}</Text>
                  <Ionicons name={contactMenuOpen ? 'chevron-up' : 'chevron-down'} size={16} color="#0B0F13" />
                </Pressable>
                <DropdownPanel anchor={contactAnchor} open={contactMenuOpen} onClose={() => setContactMenuOpen(false)}>
                  {CONTACT_OPTIONS.map((o) => (
                    <Pressable
                      key={o.value}
                      accessibilityRole="menuitem"
                      accessibilityState={{ selected: contactType === o.value }}
                      onPress={() => {
                        setContactType(o.value);
                        setContactMenuOpen(false);
                      }}
                      className="flex-row items-center justify-between px-5 py-3.5 active:bg-brand-field"
                    >
                      <Text className={clsx('text-base', contactType === o.value ? 'font-semibold text-brand-green' : 'text-brand-ink')}>
                        {o.label}
                      </Text>
                      {contactType === o.value ? <Ionicons name="checkmark" size={18} color="#008A47" /> : null}
                    </Pressable>
                  ))}
                </DropdownPanel>
                </View>
              </View>

              {contactType === 'email' ? (
                <Input
                  accessibilityLabel="Имейл"
                  placeholder="example@e-grad.site"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  value={email}
                  onChangeText={setEmail}
                  onSubmitEditing={next}
                />
              ) : (
                <View className="flex-row gap-2">
                  <View ref={(node) => { countryAnchor.current = node; }} collapsable={false}>
                  <Pressable
                    accessibilityRole="combobox"
                    accessibilityLabel="Държава и телефонен код"
                    accessibilityState={{ expanded: countryMenuOpen }}
                    onPress={() => setCountryMenuOpen((v) => !v)}
                    className="h-12 flex-row items-center gap-1.5 rounded-lg border border-input bg-white px-4"
                  >
                    <Text className="text-lg">{flagOf(country.code)}</Text>
                    <Text className="text-base text-brand-ink">+{country.dial}</Text>
                    <Ionicons name="chevron-down" size={14} color="#0B0F13" />
                  </Pressable>
                  </View>
                  <Input
                    accessibilityLabel="Телефонен номер"
                    placeholder="Телефонен номер"
                    keyboardType="phone-pad"
                    autoComplete="tel"
                    value={phone}
                    onChangeText={setPhone}
                    onSubmitEditing={next}
                    className="flex-1"
                  />
                  <DropdownPanel anchor={countryAnchor} open={countryMenuOpen} onClose={() => setCountryMenuOpen(false)} width={280}>
                <ScrollView style={{ maxHeight: 320 }} nestedScrollEnabled>
                  {COUNTRIES.map((c) => (
                    <Pressable
                      key={c.code}
                      accessibilityRole="menuitem"
                      accessibilityState={{ selected: country.code === c.code }}
                      onPress={() => {
                        setCountry(c);
                        setCountryMenuOpen(false);
                      }}
                      className="flex-row items-center gap-3 px-4 py-2.5 active:bg-brand-field"
                    >
                      <Text className="text-lg">{flagOf(c.code)}</Text>
                      <Text className="flex-1 text-base text-brand-ink">{c.name}</Text>
                      <Text className="text-sm text-brand-slate">+{c.dial}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
                  </DropdownPanel>
                </View>
              )}
              {(contactType === 'email' ? email : phone).length > 0 && !contactOk ? (
                <Text className="px-2 text-center text-sm text-red-700">Въведете валиден имейл или телефон.</Text>
              ) : null}

              {passwordField('Парола', 'Парола', password, setPassword, isLogin ? 'current-password' : 'new-password',
                isLogin ? next : undefined)}
              {!isLogin ? <>
                {passwordField('Потвърдете паролата', 'Потвърдете паролата', confirmation, setConfirmation, 'new-password', next)}
                {password && !validPassword(password) ? <Text className="text-center text-sm text-red-700">Нужни са поне 12 знака.</Text> : null}
                {confirmation && password !== confirmation ? <Text className="text-center text-sm text-red-700">Паролите не съвпадат.</Text> : null}
              </> : null}

              <View className="flex-row flex-wrap items-center justify-between gap-2">
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityLabel="Запомни ме"
                  accessibilityState={{ checked: remember }}
                  onPress={() => setRemember((v) => !v)}
                  className="flex-row items-center gap-2 py-2"
                >
                  <View className={clsx('h-5 w-5 items-center justify-center rounded border', remember ? 'border-primary bg-primary' : 'border-input bg-white')}>
                    {remember ? <Ionicons name="checkmark" size={15} color="#FFFFFF" /> : null}
                  </View>
                  <Text className="text-sm font-medium text-brand-ink">Запомни ме</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={switchMode} className="flex-row flex-wrap py-2">
                  <Text className="text-sm text-brand-slate">{isLogin ? 'Нямаш акаунт? ' : 'Имаш акаунт? '}</Text>
                  <Text className="text-sm font-medium text-brand-green">{isLogin ? 'Регистрирай се' : 'Влез'}</Text>
                </Pressable>
              </View>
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
                {(cities ?? []).filter((c) => c.neighborhoods > 0).map((c) => {
                  const on = city?.id === c.id;
                  return (
                    <Pressable
                      key={c.id}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      onPress={() => setCity(c)}
                      className={clsx(
                        'rounded-full px-4 py-2.5',
                        on ? 'bg-brand-green' : 'bg-brand-field active:bg-brand-border',
                      )}
                    >
                      <Text className={clsx('text-sm font-medium', on ? 'text-white' : 'text-brand-ink')}>{c.name}</Text>
                    </Pressable>
                  );
                })}
                {cities !== null && cities.length === 0 ? (
                  <Text className="text-sm text-brand-slate">Няма импортирани градове в базата.</Text>
                ) : null}
                {cities === null ? <Button title="Зареди градовете отново" variant="outline" onPress={() => {
                  setError(null);
                  fetchCities().then(setCities).catch(() => setError('Градовете не могат да се заредят. Опитайте отново.'));
                }} /> : null}
              </View>
            </Section>
          ) : null}

          {step === 3 ? (
            <Section title="Квартал" hint={`Потърсете квартала си в ${city?.name ?? 'града'}.`}>
              {neighborhoods === null ? (
                <Text className="text-center text-sm text-brand-slate">Зареждане на кварталите…</Text>
              ) : neighborhoods.length === 0 ? (
                <Text className="text-center text-sm text-brand-slate">
                  За този град още няма квартали. Върнете се и изберете друг град.
                </Text>
              ) : (
                <NeighborhoodSearch
                  items={neighborhoods}
                  selected={neighborhood}
                  query={neighborhoodQuery}
                  onQuery={setNeighborhoodQuery}
                  onSelect={(n) => {
                    setNeighborhood(n);
                    setNeighborhoodQuery('');
                  }}
                />
              )}
            </Section>
          ) : null}

          {error ? (
            <View className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
              <Text accessibilityRole="alert" accessibilityLiveRegion="polite" className="text-sm text-red-700">{error}</Text>
            </View>
          ) : null}

          <View className="flex-row items-center gap-3">
            {!isLogin && step > 0 ? (
              <Button title="Назад" variant="ghost" disabled={busy} onPress={() => setStep(step - 1)} className="px-5" />
            ) : null}
            <Button
              title={busy ? 'Моля, изчакайте…' : isLogin ? 'Влез' : step === STEPS.length - 1 ? 'Създай профил' : 'Напред'}
              disabled={!canNext || busy}
              onPress={next}
              className="flex-1"
            />
          </View>

          <View className="gap-3 border-t border-brand-border pt-4">
            <View className="flex-row items-start gap-2">
              <Ionicons name="shield-checkmark-outline" size={16} color="#087443" />
              <Text className="flex-1 text-xs leading-5 text-brand-slate">
                Данните се ползват само за профила ви. Можете да излезете от акаунта си в „Профил“.
              </Text>
            </View>
            {isLogin ? <Text className="text-xs leading-5 text-brand-slate">
              Ако сте създали профил преди въвеждането на пароли или сте забравили паролата, потърсете съдействие от администратора за проверка на самоличността.
            </Text> : null}
          </View>
        </Card>
      </View>
    </ScrollView>
  );
}

function WelcomeIntro() {
  return (
    <View className="w-[36%] justify-center gap-10 rounded-xl border border-brand-border bg-white p-8">
      <BrandMark />
      <View className="gap-4">
        <Text className="text-3xl font-bold tracking-tight text-brand-ink">Гражданска платформа</Text>
        <Text className="text-base leading-6 text-brand-slate">
          Предлагайте квартални проекти, подавайте сигнали и следете градския транспорт.
        </Text>
      </View>
    </View>
  );
}

// Търсене на квартал: полето филтрира списъка с всички квартали на града.
function NeighborhoodSearch({
  items,
  selected,
  query,
  onQuery,
  onSelect,
}: {
  items: Neighborhood[];
  selected: Neighborhood | null;
  query: string;
  onQuery: (value: string) => void;
  onSelect: (neighborhood: Neighborhood | null) => void;
}) {
  const term = query.trim().toLowerCase();
  const matches = term ? items.filter((n) => n.name.toLowerCase().includes(term)) : items;

  return (
    <View className="gap-3">
      {selected ? (
        <View className="flex-row items-center justify-between rounded-full bg-brand-field px-5 py-2.5">
          <Text className="text-sm font-medium text-brand-ink">Избран: {selected.name}</Text>
          <Pressable accessibilityRole="button" onPress={() => onSelect(null)} className="py-1">
            <Text className="text-sm font-medium text-brand-green">Смени</Text>
          </Pressable>
        </View>
      ) : null}

      <Input
        accessibilityLabel="Търсене на квартал"
        placeholder="Напишете името на квартала"
        value={query}
        onChangeText={onQuery}
        autoCorrect={false}
      />

      <ScrollView style={{ maxHeight: 320 }} nestedScrollEnabled className="rounded-2xl border border-brand-border bg-white">
        {matches.length === 0 ? (
          <Text className="px-5 py-3 text-center text-sm text-brand-slate">Няма квартал с това име.</Text>
        ) : (
          matches.map((n) => {
            const on = selected?.id === n.id;
            return (
              <Pressable
                key={n.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => onSelect(n)}
                className={clsx('flex-row items-center justify-between px-5 py-3', on ? 'bg-brand-field' : 'active:bg-brand-field')}
              >
                <Text className={clsx('text-base', on ? 'font-semibold text-brand-green' : 'text-brand-ink')}>{n.name}</Text>
                {on ? <Ionicons name="checkmark" size={18} color="#008A47" /> : null}
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <View className="gap-5">
      <View className="gap-1.5">
        <Text className="text-2xl font-bold tracking-tight text-brand-ink sm:text-3xl" accessibilityRole="header">
          {title}
        </Text>
        <Text className="text-sm leading-5 text-brand-slate">{hint}</Text>
      </View>
      <View className="gap-3">{children}</View>
    </View>
  );
}
