import { en, type Text } from './en.ts';

/** Another language is one more table of the same keys, added here. */
const tables: Record<string, Partial<Record<Text, string>>> = { en };

export type Say = (key: Text, values?: Record<string, string | number>) => string;

export function speaker(locale: string): Say {
  const table = tables[locale] ?? tables[locale.split('-')[0]!] ?? en;
  return (key, values) => (table[key] ?? en[key]).replace(/\{(\w+)\}/g, (_, name: string) => String(values?.[name] ?? ''));
}

/** 14000 is read more easily with a gap. */
export const grouped = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');
