import { z } from 'zod';

export const FORM_TAGS = [
  '基础肯定',
  '否定',
  '疑问',
  '人称/时态变换',
  '语法叠加',
  '口语高频',
  '日记第一人称',
  '书面/长句',
] as const;

export const EXPECTED_FORM_TAGS = [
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
] as const;

export const sentenceSchema = z.object({
  sentence: z.string().min(4),
  reading: z.string().min(1),
  translation: z.string().min(2),
  formTag: z.enum(FORM_TAGS),
  note: z.string().min(4),
});

export const JLPT_LEVELS = ['N5', 'N4', 'N3'] as const;

export const weekSchema = z.object({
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

export const stageSchema = z.object({
  id: z.number().int().min(1).max(4),
  title: z.string().min(4),
  weeks: z.array(z.number().int().positive()).min(1),
  summary: z.string().min(8),
});

export const jlptTierSchema = z.object({
  id: z.enum(JLPT_LEVELS),
  title: z.string().min(2),
  weeks: z.array(z.number().int().positive()).min(1),
  goal: z.string().min(8),
  studyTip: z.string().min(8),
});

export const languageMetaSchema = z.object({
  id: z.string().regex(/^[a-z]{2}$/),
  name: z.string().min(2),
  nameZh: z.string().min(1),
  nativeLabel: z.string().min(1),
  weeks: z.number().int().positive(),
  speechLang: z.string().min(2),
  readingLabel: z.string().min(1),
  stages: z.array(stageSchema).length(4),
  jlpt: z
    .object({
      studyTip: z.string().min(8),
      n5Callout: z.string().min(8),
      tiers: z.array(jlptTierSchema).length(3),
    })
    .optional(),
});

export const animeSeriesIdSchema = z.enum(['conan', 'wuthering-waves', 'guilty-crown']);

export const ANIME_SOURCE_TYPES = ['canonical', 'context'] as const;

export const animeItemSchema = z
  .object({
    id: z.string().min(3),
    sceneTag: z.string().min(2),
    jlptLevel: z.enum(JLPT_LEVELS),
    relatedWeek: z.number().int().min(1).max(20),
    grammarPoint: z.string().min(2),
    sourceType: z.enum(ANIME_SOURCE_TYPES),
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
  })
  .superRefine((item, ctx) => {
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

export const animeSeriesSchema = z.object({
  id: animeSeriesIdSchema,
  title: z.string().min(2),
  titleJa: z.string().min(2),
  items: z.array(animeItemSchema).min(12).max(24),
});

export const animeMetaSchema = z.object({
  title: z.string().min(4),
  intro: z.string().min(8),
  antiPitfallNote: z.string().min(8),
  series: z
    .array(
      z.object({
        id: animeSeriesIdSchema,
        title: z.string().min(2),
        titleJa: z.string().min(2),
        focus: z.string().min(4),
        description: z.string().min(8),
      }),
    )
    .length(3),
});

export type Sentence = z.infer<typeof sentenceSchema>;
export type WeekContent = z.infer<typeof weekSchema>;
export type LanguageMeta = z.infer<typeof languageMetaSchema>;
export type Stage = z.infer<typeof stageSchema>;
export type JlptLevel = (typeof JLPT_LEVELS)[number];
export type JlptTier = z.infer<typeof jlptTierSchema>;
export type AnimeSourceType = (typeof ANIME_SOURCE_TYPES)[number];
export type AnimeItem = z.infer<typeof animeItemSchema>;
export type AnimeSeries = z.infer<typeof animeSeriesSchema>;
export type AnimeMeta = z.infer<typeof animeMetaSchema>;
