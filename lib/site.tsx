import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from './api';
import type { Site } from './types';

const Ctx = createContext<{ site: Site | null; error: string | null; reload: () => void }>({ site: null, error: null, reload: () => {} });

// Loads tours and settings once; keeps the last copy so the apps open offline.
export function SiteProvider({ children }: { children: ReactNode }) {
  const [site, setSite] = useState<Site | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => {
    api<Site>('/api/site')
      .then((s) => { setSite(s); setError(null); AsyncStorage.setItem('site', JSON.stringify(s)).catch(() => {}); })
      .catch((e) => setError(e.message));
  };
  useEffect(() => {
    AsyncStorage.getItem('site').then((s) => { if (s) setSite((cur) => cur || JSON.parse(s)); }).catch(() => {});
    load();
  }, []);
  return <Ctx.Provider value={{ site, error, reload: load }}>{children}</Ctx.Provider>;
}
export const useSite = () => useContext(Ctx);
