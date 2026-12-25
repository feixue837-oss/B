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

export const weekSchema = z.object({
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

export const stageSchema = z.object({
  id: z.number().int().min(1).max(4),
  title: z.string().min(4),
  weeks: z.array(z.number().int().positive()).min(1),
  summary: z.string().min(8),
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
});

export type Sentence = z.infer<typeof sentenceSchema>;
export type WeekContent = z.infer<typeof weekSchema>;
export type LanguageMeta = z.infer<typeof languageMetaSchema>;
export type Stage = z.infer<typeof stageSchema>;
