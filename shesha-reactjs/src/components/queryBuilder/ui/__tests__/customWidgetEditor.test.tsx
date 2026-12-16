import React, { useMemo, useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { IProperty } from '@/providers/queryBuilder/models';
import { findField } from '../../catalogue/fields';
import { getOperator } from '../../catalogue/operators';
import { createEmptyTree, newNodeId } from '../../model/factories';
import { QueryAction, queryReducer } from '../../model/reducer';
import { exportToJsonLogic } from '../../jsonLogic/export';
import { QueryTree, RuleNode } from '../../model/types';
import { BuilderContextProvider } from '../context';
import { RuleValueEditor } from '../ruleValueEditor';

const stateProperty: IProperty = {
  propertyName: 'state',
  dataType: 'string',
  label: 'State',
  visible: true,
  childProperties: [],
  preferWidgets: ['workflowState'],
};

const customWidgets = {
  workflowState: {
    factory: ({ value, setValue, readonly }: { value?: unknown; setValue: (next: unknown) => void; readonly?: boolean }) => (
      <input
        data-testid="workflow-state-widget"
        value={typeof value === 'string' ? value : ''}
        onChange={(event) => setValue(event.target.value)}
        disabled={readonly === true}
      />
    ),
  },
};

const Harness: React.FC<{ registry?: Record<string, unknown> | undefined; onTree: (tree: QueryTree) => void }> = ({ registry, onTree }) => {
  const rule = useMemo<RuleNode>(() => ({ kind: 'rule', id: newNodeId(), field: 'state', operator: 'is', values: [{ source: 'value' }] }), []);
  const [tree, setTree] = useState<QueryTree>(() => {
    const root = createEmptyTree();
    return { ...root, children: [rule] };
  });
  const dispatch = (action: QueryAction): void => {
    setTree((prev) => {
      const next = queryReducer(prev, action);
      onTree(next);
      return next;
    });
  };
  const fields = [stateProperty];
  const field = findField(fields, 'state');
  if (!field) throw new Error('field not resolved');
  const node = tree.children[0];
  if (node?.kind !== 'rule') throw new Error('rule not found');
  return (
    <BuilderContextProvider value={{ tree, fields, readOnly: false, dispatch, customWidgets: registry }}>
      <RuleValueEditor rule={node} field={field} operator={getOperator('is')} />
    </BuilderContextProvider>
  );
};

describe('custom widget contract', () => {
  it('renders the registered widget and its value reaches the exported JsonLogic', () => {
    let latest: QueryTree | undefined;
    render(
      <Harness
        registry={customWidgets}
        onTree={(tree) => {
          latest = tree;
        }}
      />,
    );
    const widget = screen.getByTestId('workflow-state-widget');
    fireEvent.change(widget, { target: { value: 'approved' } });
    expect(latest).toBeDefined();
    expect(exportToJsonLogic(latest as QueryTree)).toEqual({ and: [{ '==': [{ var: 'state' }, 'approved'] }] });
  });

  it('falls back to the stock editor without a registry', () => {
    render(<Harness registry={undefined} onTree={() => undefined} />);
    expect(screen.queryByTestId('workflow-state-widget')).toBeNull();
  });
});
