import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { fetchMe, logout as apiLogout, register, type ApiUser } from './api';
import { TOPICS, type TopicId } from './data';

export type Profile = ApiUser;

export type RegisterInput = {
  contact: string;
  firstName: string;
  lastName: string;
  city: string;
};

type AppState = {
  ready: boolean; // true, след като се провери запазената сесия
  profile: Profile | null;
  saveProfile: (input: RegisterInput) => Promise<void>;
  signOut: () => Promise<void>;
  topics: TopicId[];
  toggleTopic: (id: TopicId) => void;
  joinedMissions: string[];
  toggleMission: (id: string) => void;
};

const SESSION_KEY = 'egrad.session';

const AppContext = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  // По подразбиране са избрани всички теми; гражданинът може да ги промени в „Профил“.
  const [topics, setTopics] = useState<TopicId[]>(TOPICS.map((t) => t.id));
  const [joinedMissions, setJoinedMissions] = useState<string[]>([]);

  // Възстановяване на сесията при отваряне на приложението.
  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem(SESSION_KEY);
      if (saved) {
        try {
          const { user } = await fetchMe(saved);
          setToken(saved);
          setProfile(user);
        } catch {
          // Сесията е невалидна или сървърът е недостъпен – започваме без вход.
          await AsyncStorage.removeItem(SESSION_KEY);
        }
      }
      setReady(true);
    })();
  }, []);

  const saveProfile = useCallback(async (input: RegisterInput) => {
    const result = await register(input);
    await AsyncStorage.setItem(SESSION_KEY, result.token);
    setToken(result.token);
    setProfile(result.user);
  }, []);

  const signOut = useCallback(async () => {
    if (token) {
      try {
        await apiLogout(token);
      } catch {
        // Ако сървърът е недостъпен, локалната сесия се изчиства все пак.
      }
    }
    await AsyncStorage.removeItem(SESSION_KEY);
    setToken(null);
    setProfile(null);
    setJoinedMissions([]);
  }, [token]);

  const toggleTopic = useCallback((id: TopicId) => {
    setTopics((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
  }, []);

  const toggleMission = useCallback((id: string) => {
    setJoinedMissions((prev) => (prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]));
  }, []);

  const value = useMemo(
    () => ({ ready, profile, saveProfile, signOut, topics, toggleTopic, joinedMissions, toggleMission }),
    [ready, profile, saveProfile, signOut, topics, toggleTopic, joinedMissions, toggleMission],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
