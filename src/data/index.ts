import { CategoryId, GrammarItem, GrammarVocab } from '../types/grammar';
import cat01Time from './n3/cat01_time.json';
import cat02Reason from './n3/cat02_reason.json';
import cat03Condition from './n3/cat03_condition.json';
import cat04Contrast from './n3/cat04_contrast.json';
import cat05Guess from './n3/cat05_guess.json';
import cat06Will from './n3/cat06_will.json';
import cat07Degree from './n3/cat07_degree.json';
import cat08State from './n3/cat08_state.json';
import cat09Target from './n3/cat09_target.json';
import cat10Keigo from './n3/cat10_keigo.json';

export const GRAMMARS_BY_CATEGORY: Record<CategoryId, GrammarItem[]> = {
  time: cat01Time as GrammarItem[],
  reason: cat02Reason as GrammarItem[],
  condition: cat03Condition as GrammarItem[],
  contrast: cat04Contrast as GrammarItem[],
  guess: cat05Guess as GrammarItem[],
  will: cat06Will as GrammarItem[],
  degree: cat07Degree as GrammarItem[],
  state: cat08State as GrammarItem[],
  target: cat09Target as GrammarItem[],
  keigo: cat10Keigo as GrammarItem[]
};

export const ALL_GRAMMARS: GrammarItem[] = [
  ...GRAMMARS_BY_CATEGORY.time,
  ...GRAMMARS_BY_CATEGORY.reason,
  ...GRAMMARS_BY_CATEGORY.condition,
  ...GRAMMARS_BY_CATEGORY.contrast,
  ...GRAMMARS_BY_CATEGORY.guess,
  ...GRAMMARS_BY_CATEGORY.will,
  ...GRAMMARS_BY_CATEGORY.degree,
  ...GRAMMARS_BY_CATEGORY.state,
  ...GRAMMARS_BY_CATEGORY.target,
  ...GRAMMARS_BY_CATEGORY.keigo
];

export const GRAMMAR_MAP: Record<string, GrammarItem> = ALL_GRAMMARS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, GrammarItem>
);

export function getGrammarsByCategory(categoryId: CategoryId): GrammarItem[] {
  return GRAMMARS_BY_CATEGORY[categoryId] ?? [];
}

export function getGrammarById(grammarId: string): GrammarItem | undefined {
  return GRAMMAR_MAP[grammarId];
}

export interface ExtractedExampleVocab extends GrammarVocab {
  id: string;
  sourceGrammarId: string;
  sourceExpression: string;
  exampleSentence?: string;
  exampleTranslation?: string;
}

export function makeVocabId(baseForm: string, reading: string): string {
  return `vocab-${baseForm.trim()}-${reading.trim()}`;
}

export const ALL_EXTRACTED_VOCAB: ExtractedExampleVocab[] = (() => {
  const seen = new Map<string, ExtractedExampleVocab>();
  for (const grammar of ALL_GRAMMARS) {
    const firstCloze = grammar.clozeQuestions[0];
    for (const v of grammar.vocab ?? []) {
      const id = makeVocabId(v.baseForm, v.reading);
      if (!seen.has(id)) {
        seen.set(id, {
          ...v,
          id,
          sourceGrammarId: grammar.id,
          sourceExpression: grammar.expression,
          exampleSentence: firstCloze?.fullSentence,
          exampleTranslation: firstCloze?.translation
        });
      }
    }
  }
  return Array.from(seen.values());
})();
