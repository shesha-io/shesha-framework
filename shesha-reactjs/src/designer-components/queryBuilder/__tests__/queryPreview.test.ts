import { describe, expect, it } from 'vitest';
import { extractPreviewError, extractTotalCount, hasRuntimeExpressions } from '../queryPreview';

describe('hasRuntimeExpressions', () => {
  it('finds an evaluate node at any depth', () => {
    const logic = {
      and: [
        { '==': [{ var: 'firstName' }, 'Sys'] },
        { '>=': [{ var: 'creationTime' }, { evaluate: [{ expression: '{{data.from}}', type: 'mustache', required: true }] }] },
      ],
    };
    expect(hasRuntimeExpressions(logic)).toBe(true);
  });

  it('is false for plain filters, scalars and empty logic', () => {
    expect(hasRuntimeExpressions({ and: [{ startsWith: [{ var: 'firstName' }, 'Sys'] }] })).toBe(false);
    expect(hasRuntimeExpressions(undefined)).toBe(false);
    expect(hasRuntimeExpressions('{{data.id}}')).toBe(false);
  });

  it('treats a specification condition as a runtime expression, but not a plain specification', () => {
    expect(hasRuntimeExpressions({ and: [{ is_satisfied: [{ var: 'Ns.Spec' }, 'return data.x;'] }] })).toBe(true);
    expect(hasRuntimeExpressions({ and: [{ is_satisfied: [{ var: 'Ns.Spec' }] }] })).toBe(false);
  });
});

describe('extractTotalCount', () => {
  it('reads the abp envelope', () => {
    expect(extractTotalCount({ result: { totalCount: 42, items: [] }, success: true })).toBe(42);
  });

  it('reads a bare result object', () => {
    expect(extractTotalCount({ totalCount: 0, items: [] })).toBe(0);
  });

  it('returns undefined for error payloads and non-objects', () => {
    expect(extractTotalCount({ result: null, success: false })).toBeUndefined();
    expect(extractTotalCount(null)).toBeUndefined();
    expect(extractTotalCount('nope')).toBeUndefined();
  });
});

describe('extractPreviewError', () => {
  const abpError = (message: string): unknown => ({
    result: null,
    success: false,
    error: {
      code: 0,
      message: 'Your request is not valid!',
      details: `The following errors were detected during validation.\n - ${message}\n`,
      validationErrors: [{ message, members: null }],
    },
  });

  it('surfaces the reason behind the converter wrapping, as the backend actually returns it', () => {
    const payload = abpError("Error trying to resolve field 'personList'.\r\nInner Exception: Operator `frobnicate` is not supported");
    expect(extractPreviewError(payload).error).toBe("The query isn't valid: Operator `frobnicate` is not supported");
  });

  it('keeps the full backend error in the detail', () => {
    const payload = abpError("Error trying to resolve field 'personList'.\r\nInner Exception: 'noSuchProp' is not a member of type 'Shesha.Domain.Person' (Parameter 'propertyOrFieldName')");
    const { error, detail } = extractPreviewError(payload);
    expect(error).toBe("The query isn't valid: 'noSuchProp' is not a member of type 'Shesha.Domain.Person' (Parameter 'propertyOrFieldName')");
    expect(detail).toContain('Your request is not valid!');
    expect(detail).toContain("Error trying to resolve field 'personList'");
  });

  it('uses the details when there are no inner exceptions to unwrap', () => {
    const payload = { result: null, error: { message: 'Your request is not valid!', details: 'Operator `datetime_add` is not supported' } };
    expect(extractPreviewError(payload).error).toBe("The query isn't valid: Operator `datetime_add` is not supported");
  });

  it('falls back to the message, then to a generic text', () => {
    expect(extractPreviewError({ error: { message: 'Your request is not valid!' } }).error).toBe('Your request is not valid!');
    expect(extractPreviewError({}).error).toBe('The query could not be checked');
    expect(extractPreviewError(new Error('network down')).error).toBe('network down');
  });
});
