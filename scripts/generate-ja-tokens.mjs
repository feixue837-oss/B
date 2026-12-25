import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import kuromoji from 'kuromoji';

const require = createRequire(import.meta.url);
const dicPath = require.resolve('kuromoji/package.json').replace(/package\.json$/, 'dict');
const root = process.cwd();
const compounds = JSON.parse(readFileSync(join(root, 'scripts/ja-compounds.json'), 'utf8'));
const glosses = JSON.parse(readFileSync(join(root, 'scripts/ja-glosses.json'), 'utf8'));

const PARTICLES = new Set(['は', 'が', 'を', 'に', 'で', 'の', 'へ', 'と', 'も', 'から', 'まで', 'よ', 'ね', 'か', 'けど', 'ので', 'のに', 'ば', 'たら', 'なら']);

const WEEK_GRAMMAR = {
  1: ['は', 'です', 'だ', 'これ', 'それ', 'あれ', 'この', 'その', 'あの', 'こちら', 'あちら', 'ではない', 'ではありません', 'じゃない'],
  2: ['は', 'が', 'を', 'に', 'で', 'へ', 'から', 'まで'],
  3: ['くない', 'かった', 'ではない', 'じゃない', 'な'],
  4: ['いる', 'ある', 'います', 'あります', 'いない', 'ない'],
  5: ['ます', 'ました', 'ません', 'ましょう', 'です'],
  6: ['て', 'ている', 'ています', 'てください', 'ても', 'ては'],
  7: ['ない', 'た', 'なかった', 'なかった'],
  8: [],
  9: ['たい', 'つもり', 'よう', 'できる', 'できます', 'できます'],
  10: ['から', 'ので', 'けど', 'のに', 'が'],
  11: ['と', 'ば', 'たら', 'なら'],
  12: ['あげる', 'もらう', 'くれる', 'ください', 'いただく', 'くださる'],
  13: ['ている', 'ています', 'てある', 'てあります'],
  14: ['れる', 'られる', 'せる', 'させる', 'され'],
  15: ['てみる', 'てしまう', 'ておく', 'ていく', 'てくる', 'ちゃう', 'じゃう', 'ちまう', 'とく'],
  16: ['そう', 'よう', 'らしい', 'はず', 'かもしれない', 'かもしれません'],
  17: ['いらっしゃる', '申す', 'いたす', 'いただく', 'くださる', 'ござる', 'おっしゃる'],
  18: ['てる', 'ちゃう', 'じゃう', 'ちまう', 'ね', 'よ', 'っけ', 'んだ', 'んです'],
  19: ['にとって', 'について', 'によって', 'わけ', 'もの'],
  20: ['まず', 'それから', 'そのため', '次に', '最後に', '一方'],
};

function kataToHira(input) {
  return input.replace(/[\u30a1-\u30f6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

function hasKanji(text) {
  return /[\u4e00-\u9fff々]/.test(text);
}

function roleFromPos(pos, detail) {
  if (pos === '助詞') return '助词';
  if (pos === '助動詞') return '助动词';
  if (pos === '動詞') return '动词';
  if (pos === '形容詞') return '形容词';
  if (pos === '副詞') return '副词';
  if (pos === '接続詞') return '接续词';
  if (pos === '連体詞') return '连体词';
  if (pos === '感動詞') return '感叹词';
  if (pos === '接頭詞') return '接头词';
  if (pos === '記号') return '标点';
  if (detail === '形容動詞語幹') return '形容动词';
  return '名词';
}

function lookupGloss(token) {
  return glosses[token.surface] || glosses[token.base] || glosses[token.reading] || '';
}

function mergeByParts(tokens, rules) {
  const result = [];
  for (let i = 0; i < tokens.length; i += 1) {
    let matched = null;
    for (const rule of rules) {
      const slice = tokens.slice(i, i + rule.parts.length);
      if (slice.length === rule.parts.length && slice.every((token, index) => token.surface === rule.parts[index])) {
        matched = rule;
        break;
      }
    }
    if (matched) {
      result.push({
        surface: matched.surface,
        reading: matched.reading,
        base: matched.base,
        role: matched.role,
        gloss: matched.gloss,
        pos: matched.role === '助词' ? '助詞' : '複合',
      });
      i += matched.parts.length - 1;
    } else {
      result.push(tokens[i]);
    }
  }
  return result;
}

function grammarNeedles(week, grammarPoint = '') {
  const needles = new Set(WEEK_GRAMMAR[week] || []);
  const extra = grammarPoint.match(/[ぁ-んァ-ン一-龯ー]+/g) || [];
  extra.forEach((item) => needles.add(item));
  return [...needles].filter(Boolean);
}

function markKinds(tokens, week, grammarPoint) {
  const needles = grammarNeedles(week, grammarPoint);
  return tokens.map((token, index) => {
    const particle = PARTICLES.has(token.surface) || token.pos === '助詞' || token.role === '助词';
    const grammar = needles.some((needle) => token.surface.includes(needle) || token.base.includes(needle) || token.surface === needle);
    let kind = 'plain';
    if (grammar) kind = 'grammar';
    else if (particle) kind = 'particle';
    if (week === 3 && (token.role === '形容词' || token.role === '形容动词')) kind = 'grammar';
    if (week === 8 && index < tokens.length - 1) {
      const next = tokens[index + 1];
      if (next.role === '名词' && (token.role === '动词' || token.role === '形容词' || token.role === '形容动词' || token.surface.endsWith('た') || token.surface.endsWith('ない'))) {
        kind = 'grammar';
      }
    }
    if (token.role === '标点') kind = 'punct';
    return { ...token, kind, particle };
  });
}

function tokenizeSentence(tokenizer, sentence, week, grammarPoint) {
  let tokens = tokenizer.tokenize(sentence).map((item) => {
    const surface = item.surface_form;
    const reading = compounds.readingOverrides[surface] || (item.reading ? kataToHira(item.reading) : surface);
    const base = item.basic_form && item.basic_form !== '*' ? item.basic_form : surface;
    return {
      surface,
      reading,
      base,
      role: roleFromPos(item.pos, item.pos_detail_1),
      gloss: '',
      pos: item.pos,
    };
  });

  tokens = mergeByParts(tokens, compounds.compounds);
  tokens = mergeByParts(tokens, compounds.phraseMerges);

  tokens = tokens.map((token) => {
    const reading = compounds.readingOverrides[token.surface] || token.reading;
    const particleHa = token.surface === 'は' && (token.pos === '助詞' || token.role === '助词');
    const particleHe = token.surface === 'へ' && (token.pos === '助詞' || token.role === '助词');
    const next = {
      ...token,
      reading: particleHa ? 'わ' : particleHe ? 'え' : reading,
    };
    next.gloss = token.gloss || lookupGloss(next);
    next.ruby = hasKanji(next.surface);
    return next;
  });

  tokens = markKinds(tokens, week, grammarPoint);

  const joined = tokens.map((token) => token.surface).join('');
  if (joined !== sentence) {
    throw new Error(`Token surfaces do not match sentence:\n${sentence}\n${joined}`);
  }

  const missing = tokens.filter((token) => token.role !== '标点' && !token.gloss);
  if (missing.length) {
    throw new Error(`Missing glosses in "${sentence}": ${missing.map((token) => `${token.surface}/${token.base}`).join(', ')}`);
  }

  return tokens.map(({ surface, reading, base, role, gloss, kind, ruby }) => ({
    surface,
    reading,
    base,
    role: kind === 'grammar' && role !== '助词' ? (role === '名词' ? role : role) : role,
    gloss,
    kind,
    ruby,
  }));
}

const tokenizer = await new Promise((resolve, reject) => {
  kuromoji.builder({ dicPath }).build((err, built) => (err ? reject(err) : resolve(built)));
});

const weekDir = join(root, 'src/data/ja/tokens/weeks');
mkdirSync(weekDir, { recursive: true });

for (const file of readdirSync(join(root, 'src/data/ja/weeks')).filter((name) => name.endsWith('.json')).sort()) {
  const week = JSON.parse(readFileSync(join(root, 'src/data/ja/weeks', file), 'utf8'));
  const payload = {
    week: week.week,
    sentences: week.sentences.map((item) => ({
      sentence: item.sentence,
      tokens: tokenizeSentence(tokenizer, item.sentence, week.week, week.keywords.join(' ')),
    })),
  };
  writeFileSync(join(weekDir, file), `${JSON.stringify(payload, null, 2)}\n`);
}

const animeOut = {};
for (const file of ['conan.json', 'wuthering-waves.json', 'guilty-crown.json']) {
  const series = JSON.parse(readFileSync(join(root, 'src/data/ja/anime', file), 'utf8'));
  for (const item of series.items) {
    animeOut[item.id] = {
      anime: {
        sentence: item.animeSentence,
        tokens: tokenizeSentence(tokenizer, item.animeSentence, item.relatedWeek, item.grammarPoint),
      },
      daily: {
        sentence: item.dailySentence,
        tokens: tokenizeSentence(tokenizer, item.dailySentence, item.relatedWeek, item.grammarPoint),
      },
    };
  }
}
mkdirSync(join(root, 'src/data/ja/tokens'), { recursive: true });
writeFileSync(join(root, 'src/data/ja/tokens/anime.json'), `${JSON.stringify(animeOut, null, 2)}\n`);
console.log('Generated Japanese token data.');
