import { PixelRatio, Platform } from 'react-native';
import Constants from 'expo-constants';

// The website calls its own server; the apps call the live site.
export const API_BASE = Platform.OS === 'web' ? '' : (process.env.EXPO_PUBLIC_API_URL || Constants.expoConfig?.extra?.apiUrl || '');

/** Full URL for an image: uploads are stored as /uploads/..., everything else is already absolute.
 *  With `width` (how wide it shows, in points), a WebP resized by our server to fit the screen instead of the full-size original. */
export const img = (u?: string, width?: number) => {
  if (!u) return undefined;
  if (width && !u.startsWith('data:')) return `${API_BASE}/img?w=${Math.round(width * Math.min(PixelRatio.get(), 2))}&u=${encodeURIComponent(u)}`;
  return u.startsWith('/') ? API_BASE + u : u;
};

/** Server photo sizes (keep in step with WIDTHS in server/index.js). */
const WIDTHS = [160, 320, 480, 640, 960, 1280, 1440, 1920];
/** Web only: every resized copy of a photo, so the browser picks the one that fits (server/index.js builds the same string for its preload). */
export const imgSrcSet = (u: string) => WIDTHS.map((w) => `${API_BASE}/img?w=${w}&u=${encodeURIComponent(u)} ${w}w`).join(', ');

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

/** Nights in a free-text duration like "5 nights 6 days" or "8 Day 7 Nights"; 0 if unknown. */
export const nights = (d: string) => Number(d.match(/(\d+)\s*n/i)?.[1] || 0);

/** Tours whose text contains every word of the search. */
export const searchTours = <T extends { title: string; location: string; summary: string; category: string }>(tours: T[], q: string) => {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return tours.filter((t) => words.every((w) => `${t.title} ${t.location} ${t.summary} ${t.category}`.toLowerCase().includes(w)));
};
