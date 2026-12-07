import { View } from 'react-native';
import { Page, POLICY_LINKS } from './layout';
import { Container, T } from './ui';
import { useSite } from '@/lib/site';
import { C } from '@/lib/theme';
import type { Policies } from '@/lib/types';

type Block = { kind: 'h' | 'li' | 'p'; lines: string[] };
/** Groups lines: "## " heading, consecutive "- " bullets, other consecutive lines a paragraph; blank lines split. */
function blocks(text: string) {
  const out: Block[] = [];
  let prev: Block | null = null;
  for (const raw of text.split('\n')) {
    const l = raw.trim();
    if (!l) { prev = null; continue; }
    const kind = l.startsWith('## ') ? 'h' : l.startsWith('- ') ? 'li' : 'p';
    const body = kind === 'p' ? l : l.slice(kind === 'h' ? 3 : 2);
    if (prev && prev.kind === kind && kind !== 'h') prev.lines.push(body);
    else out.push((prev = { kind, lines: [body] }));
  }
  return out;
}

/** A policy page. Text comes from the admin: blank line between paragraphs, "## " for a heading, "- " for a bullet. */
export function PolicyPage({ id }: { id: keyof Policies }) {
  const { site } = useSite();
  const text = site?.settings.policies?.[id] || '';
  const title = POLICY_LINKS.find((p) => p.key === id)!.label;
  return (
    <Page>
      <Container style={{ paddingVertical: 36, maxWidth: 860, gap: 12 }}>
        <T w="bold" accessibilityRole="header" style={{ fontSize: 30, color: C.navy }}>{title}</T>
        {blocks(text).map((b, i) =>
          b.kind === 'h' ? <T key={i} w="semi" accessibilityRole="header" style={{ fontSize: 20, marginTop: 10 }}>{b.lines[0]}</T>
          : b.kind === 'li' ? (
            <View key={i} style={{ gap: 6 }}>
              {b.lines.map((l, j) => <T key={j} style={{ lineHeight: 24, paddingLeft: 14 }}>{'•  ' + l}</T>)}
            </View>
          ) : <T key={i} style={{ lineHeight: 24 }}>{b.lines.join(' ')}</T>)}
      </Container>
    </Page>
  );
}
