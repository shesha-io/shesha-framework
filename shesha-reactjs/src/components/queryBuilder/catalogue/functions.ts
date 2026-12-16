import { FieldKind } from './fields';

export type FunctionArgEditor = 'date-base' | 'text-base' | 'number' | 'unit';

export interface FunctionArgDef {
  name: string;
  editor: FunctionArgEditor;
  options?: readonly string[];
}

export interface FunctionDef {
  key: string;
  label: string;
  kinds: FieldKind[];
  args: FunctionArgDef[];
}

const DATE_ADD_UNITS = ['minute', 'hour', 'day', 'week', 'month', 'year'] as const;

/** The functions the backend converter translates to SQL; keys are the JsonLogic operators it accepts. */
const FUNCTIONS: FunctionDef[] = [
  { key: 'now', label: 'now', kinds: ['date', 'datetime'], args: [] },
  {
    key: 'date_add',
    label: 'date add',
    kinds: ['date', 'datetime'],
    args: [
      { name: 'date', editor: 'date-base' },
      { name: 'amount', editor: 'number' },
      { name: 'unit', editor: 'unit', options: DATE_ADD_UNITS },
    ],
  },
  { key: 'toUpperCase', label: 'uppercase', kinds: ['text'], args: [{ name: 'text', editor: 'text-base' }] },
  { key: 'toLowerCase', label: 'lowercase', kinds: ['text'], args: [{ name: 'text', editor: 'text-base' }] },
  { key: 'trim', label: 'trim', kinds: ['text'], args: [{ name: 'text', editor: 'text-base' }] },
  { key: 'length', label: 'length of', kinds: ['number'], args: [{ name: 'text', editor: 'text-base' }] },
  { key: 'year', label: 'year of', kinds: ['number'], args: [{ name: 'date', editor: 'date-base' }] },
  { key: 'month', label: 'month of', kinds: ['number'], args: [{ name: 'date', editor: 'date-base' }] },
  { key: 'day', label: 'day of', kinds: ['number'], args: [{ name: 'date', editor: 'date-base' }] },
];

const byKey = new Map(FUNCTIONS.map((def) => [def.key, def]));

export const getFunction = (key: string | undefined): FunctionDef | undefined => key === undefined ? undefined : byKey.get(key);

export const getFunctionsForKind = (kind: FieldKind | undefined): FunctionDef[] =>
  FUNCTIONS.filter((def) => def.kinds.includes(kind ?? 'unknown'));

/** Chainable argument functions: what a `text-base` or `date-base` argument may nest. */
export const getFunctionsForArgEditor = (editor: FunctionArgEditor): FunctionDef[] => {
  if (editor === 'text-base') return FUNCTIONS.filter((def) => ['toUpperCase', 'toLowerCase', 'trim'].includes(def.key));
  if (editor === 'date-base') return FUNCTIONS.filter((def) => def.key === 'date_add');
  return [];
};
