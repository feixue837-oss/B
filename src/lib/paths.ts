const rawBase = import.meta.env.BASE_URL || '/';

export const baseUrl = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

export function withBase(path = ''): string {
  const cleaned = path.replace(/^\/+/, '');
  return `${baseUrl}${cleaned}`;
}

export function weekSlug(week: number): string {
  return `week-${String(week).padStart(2, '0')}`;
}

export function languagePath(lang: string): string {
  return withBase(`${lang}/`);
}

export function weekPath(lang: string, week: number): string {
  return withBase(`${lang}/${weekSlug(week)}/`);
}

export function homePath(): string {
  return withBase('');
}

export function animePath(): string {
  return withBase('ja/anime/');
}
