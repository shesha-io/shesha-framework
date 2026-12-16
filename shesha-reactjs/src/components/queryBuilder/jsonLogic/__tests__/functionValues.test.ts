import { describe, expect, it } from 'vitest';
import { exportToJsonLogic } from '../export';
import { importFromJsonLogic } from '../import';
import { FunctionValue, isRuleNode, QueryTree } from '../../model/types';
import { createGroup, newNodeId } from '../../model/factories';

const treeWith = (value: FunctionValue, field = 'creationTime', operator = 'less_or_equal'): QueryTree => {
  const group = createGroup();
  group.children.push({ kind: 'rule', id: newNodeId(), field, operator, values: [value] });
  return group;
};

describe('function value export', () => {
  it('exports date_add with a column base', () => {
    const value: FunctionValue = {
      source: 'function',
      name: 'date_add',
      args: [{ kind: 'field', path: 'creationTime' }, { kind: 'literal', value: 2 }, { kind: 'literal', value: 'hour' }],
    };
    expect(exportToJsonLogic(treeWith(value, 'lastModificationTime'))).toEqual({
      and: [{ '<=': [{ var: 'lastModificationTime' }, { date_add: [{ var: 'creationTime' }, 2, 'hour'] }] }],
    });
  });

  it('exports a chain of functions as a nested tree', () => {
    const value: FunctionValue = {
      source: 'function',
      name: 'toUpperCase',
      args: [{ kind: 'function', call: { name: 'trim', args: [{ kind: 'field', path: 'firstName' }] } }],
    };
    expect(exportToJsonLogic(treeWith(value, 'firstName', 'is'))).toEqual({
      and: [{ '==': [{ var: 'firstName' }, { toUpperCase: [{ trim: [{ var: 'firstName' }] }] }] }],
    });
  });

  it('exports now without arguments', () => {
    const value: FunctionValue = { source: 'function', name: 'now', args: [] };
    expect(exportToJsonLogic(treeWith(value, 'creationTime', 'less'))).toEqual({
      and: [{ '<': [{ var: 'creationTime' }, { now: [] }] }],
    });
  });

  it('drops the rule while the function is incomplete', () => {
    const noName: FunctionValue = { source: 'function', name: '', args: [] };
    expect(exportToJsonLogic(treeWith(noName))).toBeUndefined();
    const missingArg: FunctionValue = {
      source: 'function',
      name: 'date_add',
      args: [{ kind: 'now' }, { kind: 'literal' }, { kind: 'literal', value: 'day' }],
    };
    expect(exportToJsonLogic(treeWith(missingArg))).toBeUndefined();
  });
});

describe('standard operator import', () => {
  it('normalises strict equality to is / is not', () => {
    const logic = { and: [{ '===': [{ var: 'firstName' }, 'System'] }, { '!==': [{ var: 'lastName' }, 'x'] }] };
    expect(exportToJsonLogic(importFromJsonLogic(logic))).toEqual({
      and: [{ '==': [{ var: 'firstName' }, 'System'] }, { '!=': [{ var: 'lastName' }, 'x'] }],
    });
  });

  it('round-trips a strict (exclusive) between', () => {
    const logic = { and: [{ '<': ['2000-01-01', { var: 'creationTime' }, '2030-01-01'] }] };
    expect(exportToJsonLogic(importFromJsonLogic(logic))).toEqual(logic);
  });
});

describe('function value import', () => {
  it('round-trips an explicit null argument', () => {
    const logic = { and: [{ '==': [{ var: 'firstName' }, { trim: [null] }] }] };
    expect(exportToJsonLogic(importFromJsonLogic(logic))).toEqual(logic);
  });


  it('imports a function tree into an editable value, normalising datetime_add', () => {
    const logic = { and: [{ '>=': [{ var: 'creationTime' }, { datetime_add: [{ now: [] }, -2, 'year'] }] }] };
    const tree = importFromJsonLogic(logic);
    const rule = tree.children[0];
    expect(isRuleNode(rule)).toBe(true);
    if (!isRuleNode(rule)) return;
    expect(rule.values[0]).toEqual({
      source: 'function',
      name: 'date_add',
      args: [{ kind: 'now' }, { kind: 'literal', value: -2 }, { kind: 'literal', value: 'year' }],
    });
  });

  it('imports nested chains', () => {
    const logic = { and: [{ '==': [{ var: 'firstName' }, { toUpperCase: [{ trim: [{ var: 'firstName' }] }] }] }] };
    const tree = importFromJsonLogic(logic);
    const rule = tree.children[0];
    if (!isRuleNode(rule)) throw new Error('expected rule');
    expect(rule.values[0]).toEqual({
      source: 'function',
      name: 'toUpperCase',
      args: [{ kind: 'function', call: { name: 'trim', args: [{ kind: 'field', path: 'firstName' }] } }],
    });
  });

  it('keeps unknown operators as raw rules', () => {
    const logic = { and: [{ '>=': [{ var: 'a' }, { mystery_fn: [1] }] }] };
    const tree = importFromJsonLogic(logic);
    expect(tree.children[0]?.kind).toBe('raw');
  });
});
