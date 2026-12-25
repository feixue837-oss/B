import { animeMetaSchema, animeSeriesSchema, type AnimeItem, type AnimeMeta, type AnimeSeries } from './schema';

const metaModules = import.meta.glob('../data/ja/anime/meta.json', { eager: true });
const seriesModules = import.meta.glob('../data/ja/anime/*.json', { eager: true });

function unwrap<T>(mod: unknown): T {
  if (mod && typeof mod === 'object' && 'default' in mod) {
    return (mod as { default: T }).default;
  }
  return mod as T;
}

export function getAnimeMeta(): AnimeMeta {
  const entry = Object.values(metaModules)[0];
  if (!entry) {
    throw new Error('Missing src/data/ja/anime/meta.json');
  }
  return animeMetaSchema.parse(unwrap(entry));
}

export function getAnimeSeries(): AnimeSeries[] {
  const meta = getAnimeMeta();
  const series = Object.entries(seriesModules)
    .filter(([path]) => !path.endsWith('/meta.json'))
    .map(([, mod]) => animeSeriesSchema.parse(unwrap(mod)));

  const byId = new Map(series.map((item) => [item.id, item]));
  return meta.series.map((info) => {
    const found = byId.get(info.id);
    if (!found) {
      throw new Error(`Missing anime series file for ${info.id}`);
    }
    if (found.title !== info.title) {
      throw new Error(`Anime series title mismatch for ${info.id}`);
    }
    return found;
  });
}

export type AnimeCard = AnimeItem & { seriesId: AnimeSeries['id']; seriesTitle: string };

export function getAnimeItems(): AnimeCard[] {
  return getAnimeSeries().flatMap((series) =>
    series.items.map((item) => ({
      ...item,
      seriesId: series.id,
      seriesTitle: series.title,
    })),
  );
}

export function getAnimeItemsForWeek(weekNumber: number): AnimeCard[] {
  return getAnimeItems().filter((item) => item.relatedWeek === weekNumber);
}

export function getAnimeWeekCoverage(): Map<number, { count: number; seriesTitles: string[] }> {
  const coverage = new Map<number, { count: number; seriesTitles: string[] }>();
  for (let week = 1; week <= 20; week += 1) {
    coverage.set(week, { count: 0, seriesTitles: [] });
  }

  for (const item of getAnimeItems()) {
    const entry = coverage.get(item.relatedWeek);
    if (!entry) continue;
    entry.count += 1;
    if (!entry.seriesTitles.includes(item.seriesTitle)) {
      entry.seriesTitles.push(item.seriesTitle);
    }
  }

  return coverage;
}
