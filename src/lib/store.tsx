import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { apiGet, apiSend, fetchMe, logout as apiLogout, register, login, clearCsrf, watchSessionExpiry, ApiError, type ApiUser, type AuthPayload } from './api';
import type { Topic, TopicId } from './data';

export type Profile = ApiUser;

export type RegisterInput = {
  contact: string;
  firstName: string;
  lastName: string;
  city: string;
  neighborhoodId: number;
  password: string;
  remember: boolean;
};

// Състоянието на гражданина от сървъра: избрани теми и мисии, в които е записан.
type AccountState = { topics: TopicId[]; missionIds: number[] };

type AppState = {
  ready: boolean; // true, след като се провери запазената сесия
  token: string | null;
  profile: Profile | null;
  saveProfile: (input: RegisterInput) => Promise<void>;
  signIn: (input: { contact: string; password: string; remember: boolean }) => Promise<void>;
  signOut: () => Promise<void>;
  topicCatalog: Topic[];
  topics: TopicId[];
  toggleTopic: (id: TopicId) => Promise<void>;
  joinedMissions: number[];
  toggleMission: (id: number) => Promise<void>;
  refreshAccount: () => Promise<void>;
};

const SESSION_KEY = 'egrad.session';
const SECURE_KEY = 'egrad.session.v2';

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [topicCatalog, setTopicCatalog] = useState<Topic[]>([]);
  const [account, setAccount] = useState<AccountState>({ topics: [], missionIds: [] });

  useEffect(() => {
    watchSessionExpiry(() => {
      setToken(null); setProfile(null); setAccount({ topics: [], missionIds: [] });
      if (Platform.OS !== 'web') void SecureStore.deleteItemAsync(SECURE_KEY).catch(() => {});
    });
    return () => watchSessionExpiry(null);
  }, []);

  // Възстановяване на сесията при отваряне на приложението.
  useEffect(() => {
    (async () => {
      apiGet<{ topics: Topic[] }>('/api/topics')
        .then((r) => setTopicCatalog(r.topics))
        .catch(() => setTopicCatalog([]));

      try {
        // Legacy tokens were not password-authenticated and are never reused.
        await AsyncStorage.removeItem(SESSION_KEY);
        const saved = Platform.OS === 'web' ? null : await SecureStore.getItemAsync(SECURE_KEY);
        if (Platform.OS === 'web' || saved) {
        try {
          const { user, topics, missionIds } = await fetchMe(saved);
          setToken(Platform.OS === 'web' ? 'cookie' : saved);
          setProfile(user);
          setAccount({ topics, missionIds });
        } catch (error) {
          if (error instanceof ApiError && error.status === 401 && Platform.OS !== 'web') {
            await SecureStore.deleteItemAsync(SECURE_KEY);
          }
        }
        }
      } catch {
        // A storage failure must not leave the application on a loading screen.
      } finally { setReady(true); }
    })();
  }, []);

  // Без „Запомни ме“ сесията остава само в паметта на приложението и се губи при затваряне.
  const acceptSession = useCallback(async (result: AuthPayload, remember: boolean) => {
    if (Platform.OS !== 'web') {
      if (!result.token) throw new Error('Сесията не може да се запише.');
      if (remember) await SecureStore.setItemAsync(SECURE_KEY, result.token);
      else await SecureStore.deleteItemAsync(SECURE_KEY);
    }
    setToken(Platform.OS === 'web' ? 'cookie' : result.token!);
    setProfile(result.user);
    setAccount({ topics: result.topics, missionIds: result.missionIds });
  }, []);
  const saveProfile = useCallback(async (input: RegisterInput) => {
    await acceptSession(await register(input), input.remember);
  }, [acceptSession]);
  const signIn = useCallback(async (input: { contact: string; password: string; remember: boolean }) => {
    await acceptSession(await login(input), input.remember);
  }, [acceptSession]);

  const refreshAccount = useCallback(async () => {
    if (!token) return;
    const { topics, missionIds } = await apiGet<AccountState>('/api/me', token);
    setAccount({ topics, missionIds });
  }, [token]);

  const signOut = useCallback(async () => {
    if (token) {
      await apiLogout(token);
    }
    await AsyncStorage.removeItem(SESSION_KEY);
    if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(SECURE_KEY);
    clearCsrf();
    setToken(null);
    setProfile(null);
    setAccount({ topics: [], missionIds: [] });
  }, [token]);

  // Промяната се записва в сървъра; при грешка връщаме предишното състояние.
  const toggleTopic = useCallback(
    async (id: TopicId) => {
      if (!token) return;
      const previous = account.topics;
      const next = previous.includes(id) ? previous.filter((t) => t !== id) : [...previous, id];
      setAccount((prev) => ({ ...prev, topics: next }));
      try {
        const saved = await apiSend<AccountState>('/api/me/topics', 'PUT', token, { topics: next });
        setAccount({ topics: saved.topics, missionIds: saved.missionIds });
      } catch {
        setAccount((prev) => ({ ...prev, topics: previous }));
      }
    },
    [token, account.topics],
  );

  // Записване и отписване. Грешката (например липса на места) се подава към екрана.
  const toggleMission = useCallback(
    async (id: number) => {
      if (!token) throw new Error('Нямате активна сесия.');
      const joined = account.missionIds.includes(id);
      const result = await apiSend<{ missionIds: number[] }>(
        `/api/missions/${id}/signup`,
        joined ? 'DELETE' : 'POST',
        token,
      );
      setAccount((prev) => ({ ...prev, missionIds: result.missionIds }));
    },
    [token, account.missionIds],
  );

  const value = useMemo(
    () => ({
      ready,
      token,
      profile,
      saveProfile,
      signIn,
      signOut,
      topicCatalog,
      topics: account.topics,
      toggleTopic,
      joinedMissions: account.missionIds,
      toggleMission,
      refreshAccount,
    }),
    [ready, token, profile, saveProfile, signIn, signOut, topicCatalog, account, toggleTopic, toggleMission, refreshAccount],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
