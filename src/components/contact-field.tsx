import { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DropdownPanel, type Measurable } from './dropdown-panel';
import { Input } from './ui/input';
import { COUNTRIES, DEFAULT_COUNTRY_CODE, flagOf, type Country } from '../lib/countries';

export type ContactKind = 'email' | 'phone';

const DEFAULT_COUNTRY = COUNTRIES.find((c) => c.code === DEFAULT_COUNTRY_CODE) ?? COUNTRIES[0];

// Поле за имейл или телефон с избор на държава. onChange връща готовия контакт (+код и номер за телефон).
export function ContactField({ kind, onChange }: { kind: ContactKind; onChange: (contact: string) => void }) {
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [menuOpen, setMenuOpen] = useState(false);
  const anchor = useRef<Measurable | null>(null);

  const emit = (nextEmail: string, nextCountry: Country, nextPhone: string) =>
    onChange(kind === 'email' ? nextEmail.trim() : `+${nextCountry.dial}${nextPhone.replace(/\D/g, '')}`);

  if (kind === 'email') {
    return (
      <Input
        accessibilityLabel="Имейл"
        placeholder="example@e-grad.site"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          emit(v, country, phone);
        }}
      />
    );
  }

  return (
    <View className="flex-row gap-2">
      <View ref={(node) => { anchor.current = node; }} collapsable={false}>
        <Pressable
          accessibilityRole="combobox"
          accessibilityLabel="Държава и телефонен код"
          accessibilityState={{ expanded: menuOpen }}
          onPress={() => setMenuOpen((v) => !v)}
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
        onChangeText={(v) => {
          setPhone(v);
          emit(email, country, v);
        }}
        className="flex-1"
      />
      <DropdownPanel anchor={anchor} open={menuOpen} onClose={() => setMenuOpen(false)} width={280}>
        <ScrollView style={{ maxHeight: 320 }} nestedScrollEnabled>
          {COUNTRIES.map((c) => (
            <Pressable
              key={c.code}
              accessibilityRole="menuitem"
              accessibilityState={{ selected: country.code === c.code }}
              onPress={() => {
                setCountry(c);
                setMenuOpen(false);
                emit(email, c, phone);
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
  );
}
