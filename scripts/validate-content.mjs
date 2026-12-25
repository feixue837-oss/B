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

const weekSchema = z.object({
  week: z.number().int().positive(),
  slug: z.string().regex(/^week-\d{2}$/),
  stage: z.number().int().min(1).max(4),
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

  files.forEach((file, index) => {
    const week = weekSchema.parse(JSON.parse(readFileSync(join(weekDir, file), 'utf8')));
    const expectedWeek = index + 1;
    const expectedSlug = `week-${String(expectedWeek).padStart(2, '0')}`;
    if (file !== `${expectedSlug}.json` || week.week !== expectedWeek || week.slug !== expectedSlug) {
      errors.push(`${lang}/${file}: week numbering mismatch`);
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
}

if (weekCount !== 38) errors.push(`expected 38 weeks, found ${weekCount}`);
if (sentenceCount !== 380) errors.push(`expected 380 sentences, found ${sentenceCount}`);

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

console.log(`Validated ${languages.length} languages, ${weekCount} weeks, ${sentenceCount} sentences.`);
