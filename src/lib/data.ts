import { languageMetaSchema, weekSchema, type LanguageMeta, type WeekContent } from './schema';
import { weekSlug } from './paths';

const metaModules = import.meta.glob('../data/*/meta.json', { eager: true });
const weekModules = import.meta.glob('../data/*/weeks/*.json', { eager: true });

function langFromPath(path: string): string {
  const match = path.match(/\/data\/([^/]+)\//);
  if (!match) {
    throw new Error(`Cannot parse language id from ${path}`);
  }
  return match[1];
}

function unwrap<T>(mod: unknown): T {
  if (mod && typeof mod === 'object' && 'default' in mod) {
    return (mod as { default: T }).default;
  }
  return mod as T;
}

export function getLanguages(): LanguageMeta[] {
  return Object.entries(metaModules)
    .filter(([path]) => /\/data\/[^/]+\/meta\.json$/.test(path))
    .map(([path, mod]) => {
      const parsed = languageMetaSchema.parse(unwrap(mod));
      const folder = langFromPath(path);
      if (parsed.id !== folder) {
        throw new Error(`Language id ${parsed.id} does not match folder ${folder}`);
      }
      return parsed;
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

export function getLanguage(id: string): LanguageMeta {
  const language = getLanguages().find((item) => item.id === id);
  if (!language) {
    throw new Error(`Unknown language: ${id}`);
  }
  return language;
}

export function getWeeks(lang: string): WeekContent[] {
  const language = getLanguage(lang);
  const weeks = Object.entries(weekModules)
    .filter(([path]) => langFromPath(path) === lang)
    .map(([, mod]) => weekSchema.parse(unwrap(mod)))
    .sort((a, b) => a.week - b.week);

  if (weeks.length !== language.weeks) {
    throw new Error(`${lang} meta expects ${language.weeks} weeks, found ${weeks.length}`);
  }

  weeks.forEach((week, index) => {
    const expected = index + 1;
    if (week.week !== expected || week.slug !== weekSlug(expected)) {
      throw new Error(`${lang} week file mismatch at index ${index}`);
    }
    if (lang === 'ja' && (!week.jlptLevel || !week.jlptFocus)) {
      throw new Error(`${lang} week ${week.week} is missing jlptLevel or jlptFocus`);
    }
  });

  if (lang === 'ja') {
    const tiers = language.jlpt?.tiers;
    if (!tiers) {
      throw new Error('Japanese meta.json is missing jlpt tiers');
    }
    const mapped = new Map(tiers.flatMap((tier) => tier.weeks.map((week) => [week, tier.id])));
    weeks.forEach((week) => {
      if (mapped.get(week.week) !== week.jlptLevel) {
        throw new Error(`Japanese week ${week.week} jlptLevel does not match meta.json tiers`);
      }
    });
  }

  return weeks;
}

export function getWeek(lang: string, weekNumber: number): WeekContent {
  const week = getWeeks(lang).find((item) => item.week === weekNumber);
  if (!week) {
    throw new Error(`Missing ${lang} week ${weekNumber}`);
  }
  return week;
}

export function getAllWeekParams(): { lang: string; week: string; weekNumber: number }[] {
  return getLanguages().flatMap((language) =>
    getWeeks(language.id).map((week) => ({
      lang: language.id,
      week: week.slug,
      weekNumber: week.week,
    })),
  );
}
