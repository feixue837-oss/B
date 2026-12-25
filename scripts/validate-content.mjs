import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';

const FORM_TAGS = [
  '基础肯定',
  '否定',
  '疑问',
  '人称/时态变换',
  '语法叠加',
  '口语高频',
  '日记第一人称',
  '书面/长句',
];

const EXPECTED_FORM_TAGS = [
  '基础肯定',
  '否定',
  '疑问',
  '人称/时态变换',
  '人称/时态变换',
  '语法叠加',
  '语法叠加',
  '口语高频',
  '日记第一人称',
  '书面/长句',
];

const sentenceSchema = z.object({
  sentence: z.string().min(4),
  reading: z.string().min(1),
  translation: z.string().min(2),
  formTag: z.enum(FORM_TAGS),
  note: z.string().min(4),
});

const JLPT_LEVELS = ['N5', 'N4', 'N3'];

const weekSchema = z.object({
  week: z.number().int().positive(),
  slug: z.string().regex(/^week-\d{2}$/),
  stage: z.number().int().min(1).max(4),
  jlptLevel: z.enum(JLPT_LEVELS).optional(),
  jlptFocus: z.string().min(8).optional(),
  title: z.string().min(4),
  summary: z.string().min(8),
  keywords: z.array(z.string().min(1)).min(3),
  rule: z.object({
    whatItDoes: z.string().min(8),
    howItWorks: z.string().min(8),
    commonPitfall: z.string().min(8),
  }),
  sentences: z.array(sentenceSchema).length(10),
  microOutput: z.object({
    shadowingTip: z.string().min(8),
    diaryPrompts: z.array(z.string().min(6)).min(2).max(3),
  }),
});

const languageMetaSchema = z.object({
  id: z.string().regex(/^[a-z]{2}$/),
  name: z.string().min(2),
  nameZh: z.string().min(1),
  nativeLabel: z.string().min(1),
  weeks: z.number().int().positive(),
  speechLang: z.string().min(2),
  readingLabel: z.string().min(1),
  stages: z.array(z.object({
    id: z.number().int().min(1).max(4),
    title: z.string().min(4),
    weeks: z.array(z.number().int().positive()).min(1),
    summary: z.string().min(8),
  })).length(4),
  jlpt: z.object({
    studyTip: z.string().min(8),
    n5Callout: z.string().min(8),
    tiers: z.array(z.object({
      id: z.enum(JLPT_LEVELS),
      title: z.string().min(2),
      weeks: z.array(z.number().int().positive()).min(1),
      goal: z.string().min(8),
      studyTip: z.string().min(8),
    })).length(3),
  }).optional(),
});

const animeMetaSchema = z.object({
  title: z.string().min(4),
  intro: z.string().min(8),
  antiPitfallNote: z.string().min(8),
  series: z.array(z.object({
    id: z.enum(['conan', 'wuthering-waves', 'guilty-crown']),
    title: z.string().min(2),
    titleJa: z.string().min(2),
    focus: z.string().min(4),
    description: z.string().min(8),
  })).length(3),
});

const animeItemSchema = z.object({
  id: z.string().min(3),
  sceneTag: z.string().min(2),
  jlptLevel: z.enum(JLPT_LEVELS),
  relatedWeek: z.number().int().min(1).max(20),
  grammarPoint: z.string().min(2),
  sourceType: z.enum(['canonical', 'context']),
  character: z.string().min(2),
  episodeOrChapter: z.string().min(2).optional(),
  scene: z.string().min(4),
  animeSentence: z.string().min(4),
  animeReading: z.string().min(2),
  animeTranslation: z.string().min(2),
  toneNote: z.string().min(4),
  dailySentence: z.string().min(4),
  dailyReading: z.string().min(2),
  dailyTranslation: z.string().min(2),
}).superRefine((item, ctx) => {
  if (item.sourceType === 'canonical' && !item.episodeOrChapter?.trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `${item.id}: canonical cards require episodeOrChapter`,
      path: ['episodeOrChapter'],
    });
  }
  if (item.sourceType === 'context' && item.episodeOrChapter?.trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `${item.id}: context cards must omit episodeOrChapter`,
      path: ['episodeOrChapter'],
    });
  }
});

const animeSeriesSchema = z.object({
  id: z.enum(['conan', 'wuthering-waves', 'guilty-crown']),
  title: z.string().min(2),
  titleJa: z.string().min(2),
  items: z.array(animeItemSchema).min(12).max(24),
});

const dataRoot = join(process.cwd(), 'src/data');
const languages = readdirSync(dataRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory());
let weekCount = 0;
let sentenceCount = 0;
const errors = [];

for (const language of languages) {
  const lang = language.name;
  const meta = languageMetaSchema.parse(JSON.parse(readFileSync(join(dataRoot, lang, 'meta.json'), 'utf8')));
  if (meta.id !== lang) errors.push(`${lang}: meta.id mismatch`);

  const weekDir = join(dataRoot, lang, 'weeks');
  const files = readdirSync(weekDir).filter((name) => name.endsWith('.json')).sort();
  if (files.length !== meta.weeks) {
    errors.push(`${lang}: expected ${meta.weeks} week files, found ${files.length}`);
  }

  const jaWeeks = [];
  files.forEach((file, index) => {
    const week = weekSchema.parse(JSON.parse(readFileSync(join(weekDir, file), 'utf8')));
    const expectedWeek = index + 1;
    const expectedSlug = `week-${String(expectedWeek).padStart(2, '0')}`;
    if (file !== `${expectedSlug}.json` || week.week !== expectedWeek || week.slug !== expectedSlug) {
      errors.push(`${lang}/${file}: week numbering mismatch`);
    }
    if (lang === 'ja') {
      if (!week.jlptLevel || !JLPT_LEVELS.includes(week.jlptLevel)) {
        errors.push(`${lang}/${file}: missing or invalid jlptLevel`);
      }
      if (!week.jlptFocus) {
        errors.push(`${lang}/${file}: missing jlptFocus`);
      }
      jaWeeks.push(week);
    }
    week.sentences.forEach((sentence, sentenceIndex) => {
      if (sentence.formTag !== EXPECTED_FORM_TAGS[sentenceIndex]) {
        errors.push(`${lang}/${file} sentence ${sentenceIndex + 1}: expected tag ${EXPECTED_FORM_TAGS[sentenceIndex]}`);
      }
    });
    const unique = new Set(week.sentences.map((item) => item.sentence.trim().toLowerCase()));
    if (unique.size !== 10) errors.push(`${lang}/${file}: sentences are not unique`);
    weekCount += 1;
    sentenceCount += week.sentences.length;
  });

  if (lang === 'ja') {
    if (!meta.jlpt) {
      errors.push('ja: meta.json is missing jlpt tiers');
    } else {
      const mapped = new Map(meta.jlpt.tiers.flatMap((tier) => tier.weeks.map((week) => [week, tier.id])));
      jaWeeks.forEach((week) => {
        if (mapped.get(week.week) !== week.jlptLevel) {
          errors.push(`ja/week-${String(week.week).padStart(2, '0')}.json: jlptLevel does not match meta.json tiers`);
        }
      });
      const covered = [...mapped.keys()].sort((a, b) => a - b);
      if (covered.length !== 20 || covered.some((week, index) => week !== index + 1)) {
        errors.push('ja: jlpt tiers must cover weeks 1-20 exactly once');
      }
    }
  }
}

if (weekCount !== 38) errors.push(`expected 38 weeks, found ${weekCount}`);
if (sentenceCount !== 380) errors.push(`expected 380 sentences, found ${sentenceCount}`);

const animeDir = join(dataRoot, 'ja', 'anime');
let animeItemCount = 0;
try {
  const animeMeta = animeMetaSchema.parse(JSON.parse(readFileSync(join(animeDir, 'meta.json'), 'utf8')));
  const seriesFiles = ['conan.json', 'wuthering-waves.json', 'guilty-crown.json'];
  const seenIds = new Set();
  const weekCounts = Array.from({ length: 20 }, () => 0);
  for (const file of seriesFiles) {
    const series = animeSeriesSchema.parse(JSON.parse(readFileSync(join(animeDir, file), 'utf8')));
    const expectedId = file.replace(/\.json$/, '');
    if (series.id !== expectedId) errors.push(`ja/anime/${file}: series id mismatch`);
    const metaSeries = animeMeta.series.find((item) => item.id === series.id);
    if (!metaSeries) errors.push(`ja/anime/meta.json: missing series ${series.id}`);
    series.items.forEach((item) => {
      if (seenIds.has(item.id)) errors.push(`ja/anime/${file}: duplicate id ${item.id}`);
      seenIds.add(item.id);
      if (!item.animeSentence.trim() || !item.dailySentence.trim()) {
        errors.push(`ja/anime/${file} ${item.id}: empty sentence`);
      }
      if (!item.animeReading.trim() || !item.dailyReading.trim()) {
        errors.push(`ja/anime/${file} ${item.id}: empty reading`);
      }
      if (!item.animeTranslation.trim() || !item.dailyTranslation.trim()) {
        errors.push(`ja/anime/${file} ${item.id}: empty translation`);
      }
      weekCounts[item.relatedWeek - 1] += 1;
    });
    animeItemCount += series.items.length;
  }
  weekCounts.forEach((count, index) => {
    if (count < 2) {
      errors.push(`ja/anime: week ${index + 1} needs at least 2 anime cards, found ${count}`);
    }
  });
} catch (error) {
  errors.push(`ja/anime: ${error instanceof Error ? error.message : String(error)}`);
}

if (animeItemCount < 40 || animeItemCount > 72) {
  errors.push(`expected 40-72 anime comparison cards, found ${animeItemCount}`);
}

const tokenKinds = new Set(['plain', 'particle', 'grammar', 'punct']);

function validateTokens(label, sentence, tokens) {
  if (!Array.isArray(tokens) || tokens.length === 0) {
    errors.push(`${label}: missing tokens`);
    return;
  }
  const joined = tokens.map((token) => token.surface).join('');
  if (joined !== sentence) {
    errors.push(`${label}: token surfaces do not match sentence`);
  }
  tokens.forEach((token, index) => {
    if (!token.surface) errors.push(`${label} token ${index + 1}: empty surface`);
    if (!token.reading) errors.push(`${label} token ${index + 1}: empty reading`);
    if (!token.base) errors.push(`${label} token ${index + 1}: empty base`);
    if (!token.role) errors.push(`${label} token ${index + 1}: empty role`);
    if (!tokenKinds.has(token.kind)) errors.push(`${label} token ${index + 1}: invalid kind`);
    if (token.kind !== 'punct' && !String(token.gloss || '').trim()) {
      errors.push(`${label} token ${index + 1}: missing gloss for ${token.surface}`);
    }
    if (token.ruby && !/[\u4e00-\u9fff々]/.test(token.surface)) {
      errors.push(`${label} token ${index + 1}: ruby marked on non-kanji ${token.surface}`);
    }
  });
}

try {
  const jaWeekDir = join(dataRoot, 'ja', 'weeks');
  const tokenWeekDir = join(dataRoot, 'ja', 'tokens', 'weeks');
  for (const file of readdirSync(jaWeekDir).filter((name) => name.endsWith('.json')).sort()) {
    const week = JSON.parse(readFileSync(join(jaWeekDir, file), 'utf8'));
    const tokenFile = JSON.parse(readFileSync(join(tokenWeekDir, file), 'utf8'));
    if (tokenFile.week !== week.week || tokenFile.sentences.length !== 10) {
      errors.push(`ja/tokens/${file}: week token file mismatch`);
      continue;
    }
    week.sentences.forEach((sentence, index) => {
      const entry = tokenFile.sentences[index];
      if (!entry || entry.sentence !== sentence.sentence) {
        errors.push(`ja/tokens/${file} sentence ${index + 1}: sentence mismatch`);
        return;
      }
      validateTokens(`ja/tokens/${file} sentence ${index + 1}`, sentence.sentence, entry.tokens);
    });
  }

  const animeTokens = JSON.parse(readFileSync(join(dataRoot, 'ja', 'tokens', 'anime.json'), 'utf8'));
  for (const file of ['conan.json', 'wuthering-waves.json', 'guilty-crown.json']) {
    const series = JSON.parse(readFileSync(join(dataRoot, 'ja', 'anime', file), 'utf8'));
    series.items.forEach((item) => {
      const entry = animeTokens[item.id];
      if (!entry) {
        errors.push(`ja/tokens/anime.json: missing ${item.id}`);
        return;
      }
      if (entry.anime?.sentence !== item.animeSentence) errors.push(`ja/tokens/anime.json ${item.id}: anime sentence mismatch`);
      if (entry.daily?.sentence !== item.dailySentence) errors.push(`ja/tokens/anime.json ${item.id}: daily sentence mismatch`);
      validateTokens(`ja/tokens/anime.json ${item.id} anime`, item.animeSentence, entry.anime?.tokens);
      validateTokens(`ja/tokens/anime.json ${item.id} daily`, item.dailySentence, entry.daily?.tokens);
    });
  }
} catch (error) {
  errors.push(`ja/tokens: ${error instanceof Error ? error.message : String(error)}`);
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

console.log(`Validated ${languages.length} languages, ${weekCount} weeks, ${sentenceCount} sentences, ${animeItemCount} anime cards.`);
