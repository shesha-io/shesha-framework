import { getOperator, getOperatorsForKind } from '../operators';

describe('getOperatorsForKind', () => {
  it('does not offer "is any of" / "is none of" for entity references (issue #5825)', () => {
    const keys = getOperatorsForKind('entityReference').map((op) => op.key);
    expect(keys).not.toContain('any_of');
    expect(keys).not.toContain('none_of');
  });

  it('still offers equality and emptiness operators for entity references', () => {
    const keys = getOperatorsForKind('entityReference').map((op) => op.key);
    expect(keys).toContain('is');
    expect(keys).toContain('is_not');
    expect(keys).toContain('is_empty');
    expect(keys).toContain('is_not_empty');
  });

  it('still offers "is any of" for text, number and reference-list fields', () => {
    for (const kind of ['text', 'number', 'refList'] as const) {
      expect(getOperatorsForKind(kind).map((op) => op.key)).toContain('any_of');
    }
  });

  it('keeps any_of and none_of exportable so legacy saved filters still round-trip', () => {
    expect(getOperator('any_of')?.key).toBe('any_of');
    expect(getOperator('none_of')?.key).toBe('none_of');
  });
});
