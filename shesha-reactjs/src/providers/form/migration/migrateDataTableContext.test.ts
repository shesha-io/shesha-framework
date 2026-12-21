import { describe, expect, it } from 'vitest';
import {
  collectActionConfigurations,
  findFirstNestedTableComponent,
  getActionConfigurationEntries,
  migrateDataContext,
  migrateScriptContexts,
  replaceScriptContextsInValue,
} from './migrateDataTableContext';
import { IConfigurableFormComponent, IFlatComponentsStructure } from '@/providers';
import { ITableContextComponentProps } from '@/designer-components/dataTable/tableContext/models';
import { IConfigurableActionConfiguration } from '@/interfaces/configurableAction';
import { escapeRegExp } from '@/utils/string';

const makeComponent = (id: string, type: string, extra: Record<string, unknown> = {}): IConfigurableFormComponent =>
  ({ id, type, componentName: id, propertyName: id, ...extra }) as unknown as IConfigurableFormComponent;

const makeFlatStructure = (
  components: IConfigurableFormComponent[],
  relations: Record<string, string[]> = {},
): IFlatComponentsStructure => ({
  allComponents: Object.fromEntries(components.map((c) => [c.id, c])),
  componentRelations: relations,
  parents: {},
});

const asRecord = (value: unknown): Record<string, unknown> => value as Record<string, unknown>;

const makeAction = (actionOwner: string, extra: Partial<IConfigurableActionConfiguration> = {}): IConfigurableActionConfiguration => ({
  actionOwner,
  actionName: 'Test.Action',
  handleSuccess: false,
  handleFail: false,
  ...extra,
} as IConfigurableActionConfiguration);

describe('escapeRegExp', () => {
  it('escapes regex special characters', () => {
    expect(escapeRegExp('a.b*c')).toBe('a\\.b\\*c');
    expect(escapeRegExp('plain_name-1')).toBe('plain_name-1');
  });
});

describe('findFirstNestedTableComponent', () => {
  it('returns a direct datatable child', () => {
    const dataContext = makeComponent('ctx', 'dataContext');
    const table = makeComponent('tbl', 'datatable');
    const flat = makeFlatStructure([dataContext, table], { ctx: ['tbl'] });

    expect(findFirstNestedTableComponent(flat, 'ctx')).toBe(table);
  });

  it('returns a datalist child', () => {
    const dataContext = makeComponent('ctx', 'dataContext');
    const list = makeComponent('lst', 'datalist');
    const flat = makeFlatStructure([dataContext, list], { ctx: ['lst'] });

    expect(findFirstNestedTableComponent(flat, 'ctx')).toBe(list);
  });

  it('finds a table nested inside intermediate containers', () => {
    const dataContext = makeComponent('ctx', 'dataContext');
    const container = makeComponent('c1', 'container');
    const inner = makeComponent('c2', 'container');
    const table = makeComponent('tbl', 'datatable');
    const flat = makeFlatStructure([dataContext, container, inner, table], {
      ctx: ['c1'],
      c1: ['c2'],
      c2: ['tbl'],
    });

    expect(findFirstNestedTableComponent(flat, 'ctx')).toBe(table);
  });

  it('returns the first match in DFS order', () => {
    const dataContext = makeComponent('ctx', 'dataContext');
    const list = makeComponent('lst', 'datalist');
    const table = makeComponent('tbl', 'datatable');
    const flat = makeFlatStructure([dataContext, list, table], { ctx: ['lst', 'tbl'] });

    expect(findFirstNestedTableComponent(flat, 'ctx')).toBe(list);
  });

  it('returns undefined when there is no nested table', () => {
    const dataContext = makeComponent('ctx', 'dataContext');
    const button = makeComponent('btn', 'button');
    const flat = makeFlatStructure([dataContext, button], { ctx: ['btn'] });

    expect(findFirstNestedTableComponent(flat, 'ctx')).toBeUndefined();
  });

  it('returns undefined for unknown owner', () => {
    const flat = makeFlatStructure([makeComponent('tbl', 'datatable')], {});
    expect(findFirstNestedTableComponent(flat, 'missing')).toBeUndefined();
  });
});

describe('collectActionConfigurations / getActionConfigurationEntries', () => {
  it('collects action configurations with matching ownerId', () => {
    const action = makeAction('ctx1');
    const component = makeComponent('c1', 'textField', { onChangeCustom: undefined, dblClickActionConfiguration: action });

    const result = getActionConfigurationEntries(component, 'ctx1');
    expect(result).toEqual([action]);
  });

  it('finds action configurations nested inside objects and arrays', () => {
    const nested = makeAction('ctx1');
    const component = makeComponent('c1', 'container', {
      settings: { deep: { items: [{ action: nested }] } },
    });

    const result = getActionConfigurationEntries(component, 'ctx1');
    expect(result).toEqual([nested]);
  });

  it('ignores action configurations with a different owner', () => {
    const component = makeComponent('c1', 'textField', {
      action: makeAction('otherOwner'),
      onSuccess: makeAction('ctx1'),
    });

    const result = getActionConfigurationEntries(component, 'ctx1');
    expect(result).toHaveLength(1);
    expect(result[0]?.actionOwner).toBe('ctx1');
  });

  it('does not collect plain objects that are not action configurations', () => {
    const component = makeComponent('c1', 'textField', {
      nested: { actionOwner: 'ctx1' }, // missing actionName
      other: { actionName: 'x' }, // missing actionOwner
      action: makeAction('ctx1'),
    });

    const result = getActionConfigurationEntries(component, 'ctx1');
    expect(result).toHaveLength(1);
    expect(result[0]?.actionName).toBe('Test.Action');
  });

  it('collectActionConfigurations pushes matches into the provided result array', () => {
    const result: IConfigurableActionConfiguration[] = [];
    collectActionConfigurations({ a: makeAction('ctx1'), b: [makeAction('ctx2'), makeAction('ctx1')] }, 'ctx1', result);
    expect(result).toHaveLength(2);
    expect(result.every((a) => a.actionOwner === 'ctx1')).toBe(true);
  });
});

describe('replaceScriptContextsInValue', () => {
  const pattern = /contexts\.myCtx(?![\w$])/g;

  it('replaces matches in strings', () => {
    expect(replaceScriptContextsInValue('return contexts.myCtx.getData()', pattern, 'form.components.tbl')).toBe('return form.components.tbl.getData()');
  });

  it('replaces multiple occurrences', () => {
    expect(replaceScriptContextsInValue('contexts.myCtx.a + contexts.myCtx.b', pattern, 'X')).toBe('X.a + X.b');
  });

  it('does not replace partial name matches', () => {
    expect(replaceScriptContextsInValue('contexts.myCtxExtra.value', pattern, 'X')).toBe('contexts.myCtxExtra.value');
  });

  it('handles nested objects and arrays in place', () => {
    const value = { s: 'contexts.myCtx', list: [{ code: 'contexts.myCtx.x' }], n: 5 };
    replaceScriptContextsInValue(value, pattern, 'Y');
    expect(value).toEqual({ s: 'Y', list: [{ code: 'Y.x' }], n: 5 });
  });

  it('returns non-string primitives unchanged', () => {
    expect(replaceScriptContextsInValue(42, pattern, 'X')).toBe(42);
    expect(replaceScriptContextsInValue(null, pattern, 'X')).toBeNull();
    expect(replaceScriptContextsInValue(undefined, pattern, 'X')).toBeUndefined();
  });
});

describe('migrateScriptContexts', () => {
  it('replaces contexts.<dataContextName> with form.components.<tableName> in all strings', () => {
    const component = makeComponent('c1', 'textField', {
      onInputCustom: 'contexts.orders.filter(x => x.id === contexts.orders.selectedId)',
      nested: { code: 'contexts.orders.items' },
      list: ['contexts.orders.a', 'no match'],
    });

    migrateScriptContexts(component, 'orders', 'ordersTable');

    const props = asRecord(component);
    expect(props['onInputCustom']).toBe('form.components.ordersTable.filter(x => x.id === form.components.ordersTable.selectedId)');
    expect(asRecord(props['nested'])['code']).toBe('form.components.ordersTable.items');
    expect(props['list']).toEqual(['form.components.ordersTable.a', 'no match']);
  });

  it('does not touch similarly-prefixed context names', () => {
    const component = makeComponent('c1', 'textField', { code: 'contexts.ordersExtra.value' });
    migrateScriptContexts(component, 'orders', 'ordersTable');
    expect(asRecord(component)['code']).toBe('contexts.ordersExtra.value');
  });

  it('escapes regex special characters in the data context name', () => {
    const component = makeComponent('c1', 'textField', { code: 'contexts.my.ctx.value' });
    migrateScriptContexts(component, 'my.ctx', 'tbl');
    expect(asRecord(component)['code']).toBe('form.components.tbl.value');
  });

  it('does nothing when names are missing or empty', () => {
    const component = makeComponent('c1', 'textField', { code: 'contexts.orders' });
    migrateScriptContexts(component, undefined, 'tbl');
    migrateScriptContexts(component, 'orders', '');
    migrateScriptContexts(component, '  ', 'tbl');
    expect(asRecord(component)['code']).toBe('contexts.orders');
  });
});

describe('migrateDataContext', () => {
  const dataContextProps = {
    sourceType: 'Entity',
    entityType: 'My.Entity',
    endpoint: '/api/data',
    customReorderEndpoint: '/api/reorder',
    components: [],
    dataFetchingMode: 'paging',
    defaultPageSize: 10,
    grouping: [],
    sortMode: 'standard',
    strictSortBy: 'name',
    strictSortOrder: 'asc',
    standardSorting: [],
    allowReordering: 'yes',
    permanentFilter: {},
    disableRefresh: 'false',
    onBeforeRowReorder: makeAction('ctx'),
    onAfterRowReorder: makeAction('ctx'),
  };

  it('converts dataContext to container and removes data source props', () => {
    const dataContext = makeComponent('ctx', 'dataContext', {
      componentName: 'orders',
      propertyName: 'orders',
      ...dataContextProps,
    });
    const table = makeComponent('tbl', 'datatable', { componentName: 'ordersTable', propertyName: 'ordersTable' });
    const flat = makeFlatStructure([dataContext, table], { ctx: ['tbl'] });

    migrateDataContext(flat);

    const migrated = flat.allComponents['ctx'] as ITableContextComponentProps;
    expect(migrated.type).toBe('container');
    expect(migrated.componentName).toBe('ordersContainer');
    expect(migrated.propertyName).toBe('ordersContainer');
    for (const prop of Object.keys(dataContextProps)) {
      expect(migrated).not.toHaveProperty(prop);
    }
  });

  it('retargets action configurations owned by the dataContext to the nested table', () => {
    const ownedAction = makeAction('ctx');
    const otherAction = makeAction('someoneElse');
    const dataContext = makeComponent('ctx', 'dataContext', { componentName: 'orders', propertyName: 'orders', ...dataContextProps });
    const table = makeComponent('tbl', 'datatable', { componentName: 'ordersTable' });
    const button = makeComponent('btn', 'button', {
      actionConfiguration: ownedAction,
      onSuccess: { nested: otherAction },
    });
    const flat = makeFlatStructure([dataContext, table, button], { ctx: ['tbl'], root: ['ctx', 'btn'] });

    migrateDataContext(flat);

    expect(ownedAction.actionOwner).toBe('tbl');
    expect(otherAction.actionOwner).toBe('someoneElse');
  });

  it('rewrites script contexts in all components', () => {
    const dataContext = makeComponent('ctx', 'dataContext', { componentName: 'orders', propertyName: 'orders', ...dataContextProps });
    const table = makeComponent('tbl', 'datatable', { componentName: 'ordersTable' });
    const script = makeComponent('scr', 'textField', { onInputCustom: 'contexts.orders.refresh()' });
    const flat = makeFlatStructure([dataContext, table, script], { ctx: ['tbl'], root: ['ctx', 'scr'] });

    migrateDataContext(flat);

    expect(asRecord(flat.allComponents['scr'])['onInputCustom']).toBe('form.components.ordersTable.refresh()');
  });

  it('still converts dataContext when there is no nested table', () => {
    const reorderAction = makeAction('ctx');
    const dataContext = makeComponent('ctx', 'dataContext', {
      componentName: 'orders',
      propertyName: 'orders',
      ...dataContextProps,
      onBeforeRowReorder: reorderAction,
      onAfterRowReorder: makeAction('ctx'),
    });
    const button = makeComponent('btn', 'button');
    const flat = makeFlatStructure([dataContext, button], { ctx: ['btn'] });

    migrateDataContext(flat);

    const migrated = flat.allComponents['ctx'] as ITableContextComponentProps;
    expect(migrated.type).toBe('container');
    // action configs owned by ctx are NOT retargeted without a table
    expect(reorderAction.actionOwner).toBe('ctx');
  });

  it('leaves non-dataContext components untouched', () => {
    const text = makeComponent('t1', 'textField', { componentName: 'name', label: 'Name' });
    const flat = makeFlatStructure([text], {});

    const result = migrateDataContext(flat);

    expect(result.allComponents['t1']).toBe(text);
    expect(text.type).toBe('textField');
  });

  it('handles multiple dataContexts independently', () => {
    const ctx1 = makeComponent('ctx1', 'dataContext', { componentName: 'first', propertyName: 'first' });
    const tbl1 = makeComponent('tbl1', 'datatable', { componentName: 'firstTable' });
    const ctx2 = makeComponent('ctx2', 'dataContext', { componentName: 'second', propertyName: 'second' });
    const lst2 = makeComponent('lst2', 'datalist', { componentName: 'secondList' });
    const flat = makeFlatStructure([ctx1, tbl1, ctx2, lst2], { ctx1: ['tbl1'], ctx2: ['lst2'] });

    migrateDataContext(flat);

    const migratedCtx1 = flat.allComponents['ctx1'] as ITableContextComponentProps;
    const migratedCtx2 = flat.allComponents['ctx2'] as ITableContextComponentProps;
    expect(migratedCtx1.type).toBe('container');
    expect(migratedCtx1.componentName).toBe('firstContainer');
    expect(migratedCtx2.type).toBe('container');
    expect(migratedCtx2.componentName).toBe('secondContainer');
    expect((flat.allComponents['tbl1'] as IConfigurableFormComponent).type).toBe('datatable');
    expect((flat.allComponents['lst2'] as IConfigurableFormComponent).type).toBe('datalist');
  });
});
