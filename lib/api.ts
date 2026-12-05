import { Platform } from 'react-native';
import Constants from 'expo-constants';

// The website calls its own server; the apps call the live site.
export const API_BASE = Platform.OS === 'web' ? '' : (process.env.EXPO_PUBLIC_API_URL || Constants.expoConfig?.extra?.apiUrl || '');

/** Full URL for an image: uploads are stored as /uploads/..., everything else is already absolute. */
export const img = (u?: string) => (!u ? undefined : u.startsWith('/') ? API_BASE + u : u);

export async function api<T>(path: string, opts: { method?: string; body?: unknown; token?: string | null } = {}): Promise<T> {
  const r = await fetch(API_BASE + path, {
    method: opts.method || 'GET',
    headers: { 'Content-Type': 'application/json', ...(opts.token ? { Authorization: 'Bearer ' + opts.token } : {}) },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || 'Something went wrong, please try again.'), { status: r.status });
  return data as T;
}

export const rupees = (n: number) => '₹' + n.toLocaleString('en-IN');
export const waLink = (number: string, text: string) => `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
