/* eslint-disable @typescript-eslint/no-deprecated -- these tests pin the behaviour of the compatibility adapters */
import { IStoredFilter } from '@/providers/dataTable/interfaces';
import { evaluateDynamicFilters } from '../adapters';
import { buildEvaluationContext, resolveFilter } from '../engine';

/** A filter saved by the legacy designer: a client-side function call inside a mustache expression. */
const savedFilter = {
  and: [
    { '==': [{ var: 'isActive' }, true] },
    { '>=': [{ var: 'creationTime' }, { evaluate: [{ expression: "{{DATEADD(data.creationTime, 4, 'days')}}", type: 'mustache', required: true }] }] },
  ],
};

describe('saved filter with a legacy function expression, from designer JSON to the request', () => {
  const mappings = [{ match: 'data', data: { creationTime: '2026-09-10T08:30:00' } }, { match: 'user', data: { id: 'u1' } }];

  it('withholds the request instead of running the function in the browser', async () => {
    const result = await resolveFilter(savedFilter, { context: buildEvaluationContext(mappings) });
    expect(result.status).toBe('waiting');
    expect(JSON.stringify(result.logic ?? {})).not.toContain('{{');
    expect(result.unresolved.map((item) => item.expression)).toContain("{{DATEADD(data.creationTime, 4, 'days')}}");
  });

  it('reports the unevaluated expression through the table filter path used by the data context', async () => {
    const [filter] = await evaluateDynamicFilters([{ id: 'f', name: 'f', expression: savedFilter } as IStoredFilter], mappings, undefined);
    expect(filter?.allFieldsEvaluatedSuccessfully).toBe(false);
    expect(filter?.unevaluatedExpressions).toEqual(["{{DATEADD(data.creationTime, 4, 'days')}}"]);
  });

  it('withholds the request while the record has no creation time yet', async () => {
    const [filter] = await evaluateDynamicFilters([{ id: 'f', name: 'f', expression: savedFilter } as IStoredFilter], [{ match: 'data', data: {} }], undefined);
    expect(filter?.allFieldsEvaluatedSuccessfully).toBe(false);
    expect(filter?.unevaluatedExpressions).toEqual(["{{DATEADD(data.creationTime, 4, 'days')}}"]);
  });

  it('does not wait on metadata lookups for literal-only comparisons', async () => {
    const calls: string[] = [];
    const getVariableDataType = (path: string): Promise<string | undefined> => {
      calls.push(path);
      return Promise.resolve('number');
    };
    const result = await resolveFilter(
      { and: [{ '>=': [{ var: 'age' }, 18] }, { '==': [{ var: 'name' }, 'Ann'] }] },
      { context: {}, getVariableDataType },
    );
    expect(result.status).toBe('ready');
    expect(calls).toEqual([]);
  });

  it('still resolves plain accessor expressions to literals', async () => {
    const result = await resolveFilter(
      { '>=': [{ var: 'd' }, { evaluate: [{ expression: '{{data.creationTime}}', type: 'mustache', required: true }] }] },
      { context: buildEvaluationContext(mappings) },
    );
    expect(result.status).toBe('ready');
    expect(result.logic).toEqual({ '>=': [{ var: 'd' }, '2026-09-10T08:30:00'] });
  });
});
