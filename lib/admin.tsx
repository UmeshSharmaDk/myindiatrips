import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { api } from './api';
import type { Category, Enquiry, Settings, Tour } from './types';

export type AdminData = { tours: Tour[]; categories: Category[]; settings: Settings; enquiries: Enquiry[] };
type Ctx = {
  token: string | null; data: AdminData | null; error: string;
  login: (password: string) => Promise<void>; logout: () => void; reload: () => Promise<void>;
  call: <T>(path: string, method: string, body?: unknown) => Promise<T>;
  upload: () => Promise<string | null>;
};
const AdminCtx = createContext<Ctx>(null as never);

export function AdminProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState('');

  const logout = () => { setToken(null); setData(null); AsyncStorage.removeItem('adminToken'); };
  const call = useCallback(async <T,>(path: string, method: string, body?: unknown) => {
    try { return await api<T>(path, { method, body, token }); }
    catch (e) { if ((e as { status?: number }).status === 401) logout(); throw e; }
  }, [token]);
  const reload = useCallback(async () => {
    if (!token) return;
    try { setData(await call<AdminData>('/api/admin/data', 'GET')); setError(''); } catch (e) { setError((e as Error).message); }
  }, [token, call]);

  useEffect(() => { AsyncStorage.getItem('adminToken').then((t) => t && setToken(t)); }, []);
  useEffect(() => { reload(); }, [token]);

  const login = async (password: string) => {
    const r = await api<{ token: string }>('/api/admin/login', { method: 'POST', body: { password } });
    await AsyncStorage.setItem('adminToken', r.token); setToken(r.token);
  };
  const upload = async () => {
    const pick = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.8 });
    const a = pick.assets?.[0];
    if (pick.canceled || !a?.base64) return null;
    const r = await call<{ url: string }>('/api/admin/upload', 'POST', { data: a.base64 });
    return r.url;
  };
  return <AdminCtx.Provider value={{ token, data, error, login, logout, reload, call, upload }}>{children}</AdminCtx.Provider>;
}
export const useAdmin = () => useContext(AdminCtx);

export const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
