import { deepMergeValues } from './object';

/** Refs #4603: reverting a JS setting without a script used to keep `_mode: 'code'` underneath the plain value. */
describe('deepMergeValues with JS-enabled settings', () => {
  const pickedForm = { module: 'Boxfusion.SheshaFunctionalTests.Web', name: 'details' };

  it('replaces a JS-mode wrapper with the plain value handed back on revert', () => {
    const before = { formId: { _mode: 'code', _code: undefined, _value: pickedForm } };
    const after = deepMergeValues(before, { formId: pickedForm });
    expect(after.formId).toEqual(pickedForm);
    expect(after.formId).not.toHaveProperty('_mode');
  });

  it('replaces a plain value with a JS-mode wrapper when switching to JS', () => {
    const before = { formId: pickedForm };
    const after = deepMergeValues(before, { formId: { _mode: 'code', _value: pickedForm } });
    expect(after.formId).toEqual({ _mode: 'code', _value: pickedForm });
  });

  it('replaces one wrapper with another instead of merging their keys', () => {
    const before = { label: { _mode: 'code', _code: 'return "a";', _value: 'A' } };
    const after = deepMergeValues(before, { label: { _mode: 'value', _value: 'B' } });
    expect(after.label).toEqual({ _mode: 'value', _value: 'B' });
  });

  it('still merges ordinary nested objects and untouched siblings', () => {
    const before = { formId: { _mode: 'code', _value: pickedForm }, font: { size: 12, weight: 400 } };
    const after = deepMergeValues(before, { font: { size: 14 } });
    expect(after.font).toEqual({ size: 14, weight: 400 });
    expect(after.formId).toEqual({ _mode: 'code', _value: pickedForm });
  });

  it('merges a settings bag field by field even when its key matches an operator name', () => {
    const before = { options: { filter: { enabled: true, mode: 'all' } } };
    const after = deepMergeValues(before, { options: { filter: { enabled: false } } });
    expect(after.options).toEqual({ filter: { enabled: false, mode: 'all' } });
  });

  it('still replaces a real negated expression as a whole', () => {
    const before = { condition: { '!': { and: [{ '==': [{ var: 'a' }, 1] }] } } };
    const next = { '!!': { var: 'b' } };
    const after = deepMergeValues(before, { condition: next });
    expect(after.condition).toEqual(next);
  });
});

/** Refs #3358: unticking NOT used to deep-merge the new `{and}` into the old `{'!'}` document, keeping both operators. */
describe('deepMergeValues with JsonLogic filter documents', () => {
  const rule = { '==': [{ var: 'primaryOrganisation' }, 'X'] };

  it('replaces a negated filter when NOT is unticked', () => {
    const before = { permanentFilter: { '!': { and: [rule] } } };
    const after = deepMergeValues(before, { permanentFilter: { and: [rule] } });
    expect(after.permanentFilter).toEqual({ and: [rule] });
  });

  it('replaces the root conjunction when it changes', () => {
    const before = { permanentFilter: { and: [rule] } };
    const after = deepMergeValues(before, { permanentFilter: { or: [rule] } });
    expect(after.permanentFilter).toEqual({ or: [rule] });
  });

  it('keeps a negated document intact when a rule inside changes', () => {
    const before = { permanentFilter: { '!': { and: [{ '==': [{ var: 'a' }, 1] }] } } };
    const after = deepMergeValues(before, { permanentFilter: { '!': { and: [{ '==': [{ var: 'a' }, 2] }] } } });
    expect(after.permanentFilter).toEqual({ '!': { and: [{ '==': [{ var: 'a' }, 2] }] } });
  });
});
