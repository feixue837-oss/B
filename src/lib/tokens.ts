import animeTokens from '../data/ja/tokens/anime.json';

export type JaTokenKind = 'plain' | 'particle' | 'grammar' | 'punct';

export interface JaToken {
  surface: string;
  reading: string;
  base: string;
  role: string;
  gloss: string;
  kind: JaTokenKind;
  ruby: boolean;
}

interface WeekTokenFile {
  week: number;
  sentences: Array<{ sentence: string; tokens: JaToken[] }>;
}

interface AnimeTokenFile {
  [id: string]: {
    anime: { sentence: string; tokens: JaToken[] };
    daily: { sentence: string; tokens: JaToken[] };
  };
}

const weekModules = import.meta.glob('../data/ja/tokens/weeks/*.json', { eager: true });

function unwrap<T>(mod: unknown): T {
  if (mod && typeof mod === 'object' && 'default' in mod) {
    return (mod as { default: T }).default;
  }
  return mod as T;
}

export function getWeekSentenceTokens(weekNumber: number, sentence: string): JaToken[] {
  const entry = Object.values(weekModules)
    .map((mod) => unwrap<WeekTokenFile>(mod))
    .find((item) => item.week === weekNumber);
  const found = entry?.sentences.find((item) => item.sentence === sentence);
  if (!found) {
    throw new Error(`Missing tokens for Japanese week ${weekNumber}: ${sentence}`);
  }
  return found.tokens;
}

export function getAnimeSentenceTokens(id: string, side: 'anime' | 'daily', sentence: string): JaToken[] {
  const found = (animeTokens as AnimeTokenFile)[id]?.[side];
  if (!found || found.sentence !== sentence) {
    throw new Error(`Missing tokens for anime card ${id} (${side})`);
  }
  return found.tokens;
}
