import { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { clsx } from 'clsx';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { ContactField, type ContactKind } from '../../components/contact-field';
import { Page } from '../../components/page';
import { ScreenHeader } from '../../components/screen-header';
import { Ionicons } from '@expo/vector-icons';
import { apiSend, fetchMe, requestAccountChange, type Contacts } from '../../lib/api';
import { isValidContact, normalizeContact } from '../../lib/contact';
import { Input } from '../../components/ui/input';
import { useApp } from '../../lib/store';

const CONTACT_LABEL: Record<ContactKind, string> = { email: 'Имейл', phone: 'Телефон' };

// Затъмнение и размазване на фона зад формата (backdrop-filter се показва в браузъра).
const backdropStyle = { backgroundColor: 'rgba(11, 15, 19, 0.35)', backdropFilter: 'blur(6px)' } as ViewStyle;
const fillStyle = { position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: 0 };

// Заявка за смяна: отляво е стойността, отдясно е текстът и стрелката.
function RequestLink() {
  return (
    <View className="flex-row items-center gap-1.5">
      <Text className="text-sm font-medium text-brand-green">Заявка за смяна</Text>
      <Ionicons name="chevron-forward" size={18} color="#008A47" />
    </View>
  );
}

// Профил: данни на гражданина, контакти, избор на теми за известия и изход от акаунта.
export default function ProfileScreen() {
  const { profile, token, topics, topicCatalog, toggleTopic, signOut } = useApp();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [contacts, setContacts] = useState<Contacts | null>(null);
  const [neighborhood, setNeighborhood] = useState<string | null>(null);
  const [requestKind, setRequestKind] = useState<'password' | 'email' | null>(null);
  const [reason, setReason] = useState('');
  const [hint, setHint] = useState('');
  const [requestedEmail, setRequestedEmail] = useState('');
  const [adding, setAdding] = useState<ContactKind | null>(null);
  const [newContact, setNewContact] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);

  useEffect(() => {
    fetchMe(token)
      .then((r) => {
        setContacts(r.contacts);
        setNeighborhood(r.neighborhood);
      })
      .catch(() => setContacts(null));
  }, [token]);

  // Добавя липсващия контакт (имейл или телефон) към профила.
  const addContact = async () => {
    if (!adding || !isValidContact(newContact) || busy) return;
    setBusy(true);
    setContactError(null);
    try {
      const saved = await apiSend<{ contacts: Contacts }>('/api/me/contacts', 'POST', token, { contact: newContact });
      setContacts(saved.contacts);
      setAdding(null);
      setNewContact('');
    } catch (e) {
      setContactError(e instanceof Error ? e.message : 'Контактът не може да се добави.');
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    setBusy(true);
    setError(null);
    try { await signOut(); router.replace('/welcome'); }
    catch (e) { setError(e instanceof Error ? e.message : 'Изходът не е успешен. Опитайте отново.'); }
    finally { setBusy(false); }
  };

  const openRequest = (kind: 'password' | 'email') => {
    setRequestKind(kind);
    setMessage(null);
    setError(null);
  };

  const closeRequest = () => {
    setRequestKind(null);
    setReason('');
    setHint('');
    setRequestedEmail('');
  };

  // Забравена парола и промяна на имейл се извършват от администратор, затова се изпраща заявка.
  const submitRequest = async () => {
    if (!requestKind || busy) return;
    setBusy(true); setMessage(null); setError(null);
    try {
      await requestAccountChange(token, requestKind === 'password'
        ? { kind: 'password', reason: reason.trim(), hint: hint.trim() }
        : { kind: 'email', reason: reason.trim(), requestedEmail: normalizeContact(requestedEmail) });
      closeRequest();
      setMessage('Заявката е изпратена. Администратор ще се свърже с вас.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Заявката не е изпратена.'); }
    finally { setBusy(false); }
  };

  const canSubmit = reason.trim().length >= 10 && (requestKind === 'password' || isValidContact(requestedEmail));

  return (
    <Page>
      <ScreenHeader
        title="Профил"
      />

      <Card className="gap-3">
        {([
          ['Име', profile?.firstName],
          ['Фамилия', profile?.lastName],
          ['Град', profile?.city],
          ['Квартал', neighborhood],
        ] as [string, string | null | undefined][]).map(([label, value]) => (
          <View key={label} className="gap-1">
            <Text className="text-sm text-brand-slate">{label}</Text>
            <Text className="text-base text-brand-ink">{value || '—'}</Text>
          </View>
        ))}
      </Card>

      <Card className="gap-3">
        {(['email', 'phone'] as const).map((kind) => {
          const value = contacts?.[kind] ?? null;
          return (
            <View key={kind} className={clsx('gap-2', kind === 'phone' && 'border-t border-brand-border pt-3')}>
              <Text className="text-sm text-brand-slate">{CONTACT_LABEL[kind]}</Text>
              {value && kind === 'email' ? (
                <Pressable accessibilityRole="button" onPress={() => openRequest('email')} className="flex-row items-center justify-between py-1">
                  <Text className="text-base text-brand-ink">{value}</Text>
                  <RequestLink />
                </Pressable>
              ) : value ? (
                <Text className="text-base text-brand-ink">{value}</Text>
              ) : adding === kind ? (
                <View className="gap-2">
                  <ContactField key={kind} kind={kind} onChange={setNewContact} />
                  {newContact && !isValidContact(newContact) ? (
                    <Text className="text-sm text-red-700">Въведете валиден {kind === 'email' ? 'имейл' : 'телефонен номер'}.</Text>
                  ) : null}
                  <View className="flex-row gap-2">
                    <Button title="Отказ" variant="ghost" disabled={busy} onPress={() => { setAdding(null); setNewContact(''); }} className="px-5" />
                    <Button title={busy ? 'Записване…' : 'Добави'} disabled={busy || !isValidContact(newContact)} onPress={addContact} className="flex-1" />
                  </View>
                </View>
              ) : (
                <Pressable accessibilityRole="button" onPress={() => { setAdding(kind); setContactError(null); }} className="self-start py-1">
                  <Text className="text-sm font-medium text-brand-green">+ Добави {CONTACT_LABEL[kind].toLowerCase()}</Text>
                </Pressable>
              )}
            </View>
          );
        })}
        <Pressable accessibilityRole="button" onPress={() => openRequest('password')} className="flex-row items-center justify-between border-t border-brand-border pt-3">
          <Text className="text-sm text-brand-slate">Парола</Text>
          <RequestLink />
        </Pressable>
        {contactError ? <Text accessibilityRole="alert" className="text-sm text-red-700">{contactError}</Text> : null}
      </Card>

      <Card className="gap-1">
        <Text className="text-base font-semibold text-brand-ink">Известия</Text>
        {topicCatalog.map((topic) => {
          const on = topics.includes(topic.id);
          return (
            <Pressable
              key={topic.id}
              accessibilityRole="switch"
              accessibilityLabel={topic.label}
              accessibilityState={{ checked: on }}
              onPress={() => void toggleTopic(topic.id)}
              className="flex-row items-center justify-between border-t border-brand-border py-3.5"
            >
              <Text className="flex-1 text-base text-brand-ink">{topic.label}</Text>
              <View className={clsx('h-6 w-11 justify-center rounded-full px-0.5', on ? 'bg-brand-green' : 'bg-brand-border')}>
                <View className={clsx('h-5 w-5 rounded-full bg-white', on ? 'self-end' : 'self-start')} />
              </View>
            </Pressable>
          );
        })}
      </Card>


      <Modal visible={requestKind !== null} transparent animationType="fade" onRequestClose={closeRequest}>
        <View style={backdropStyle} className="flex-1 items-center justify-center px-4">
          <Pressable accessibilityRole="button" accessibilityLabel="Затвори" onPress={closeRequest} style={fillStyle} />
        <Card className="w-full max-w-md gap-3">
          <Text className="text-base font-semibold text-brand-ink">
            {requestKind === 'password' ? 'Забравена парола' : 'Промяна на имейл'}
          </Text>
          {requestKind === 'email' ? (
            <Input
              accessibilityLabel="Нов имейл"
              placeholder="Нов имейл"
              keyboardType="email-address"
              autoCapitalize="none"
              value={requestedEmail}
              onChangeText={setRequestedEmail}
            />
          ) : null}
          <Input
            accessibilityLabel="Причина"
            placeholder={requestKind === 'password' ? 'Как загубихте паролата? (поне 10 знака)' : 'Защо искате промяна? (поне 10 знака)'}
            value={reason}
            onChangeText={setReason}
            multiline
          />
          {requestKind === 'password' ? (
            <Input
              accessibilityLabel="Последна парола, която помните"
              placeholder="Последната парола, която помните: опишете я (дължина, символи), без да я изписвате цялата"
              value={hint}
              onChangeText={setHint}
              multiline
            />
          ) : null}
          <View className="flex-row gap-2">
            <Button title="Отказ" variant="ghost" disabled={busy} onPress={closeRequest} className="px-5" />
            <Button title={busy ? 'Изпращане…' : 'Изпрати заявката'} disabled={busy || !canSubmit} onPress={submitRequest} className="flex-1" />
          </View>
        </Card>
        </View>
      </Modal>
      {error ? <Text accessibilityRole="alert" className="text-sm text-red-700">{error}</Text> : null}
      {message ? <Text accessibilityLiveRegion="polite" className="text-sm text-brand-green">{message}</Text> : null}
      <Button
        title={busy ? 'Излизане…' : 'Излез от акаунта'}
        variant="outline"
        disabled={busy}
        onPress={logout}
        className="self-center px-6"
      />
      <Text className="text-center text-sm leading-6" style={{ color: '#4B5563' }}>
        Събираме само данните, необходими за известията и мисиите. Можете да поискате преглед, износ или изтриване.
      </Text>
    </Page>
  );
}
