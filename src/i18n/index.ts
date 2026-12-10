import { en, type Dictionary } from './en';
import { pt } from './pt';

export const dictionaries: Record<string, Dictionary> = { en, pt };
export function getDictionary(lang: string): Dictionary {
  return dictionaries[lang] ?? dictionaries.en;
}
export type { Dictionary };
