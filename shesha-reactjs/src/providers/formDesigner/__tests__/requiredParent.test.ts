import { IRequiredParent } from '@/interfaces/formDesigner';
import { IConfigurableFormComponent, IFlatComponentsStructure } from '@/providers/form/models';
import { getContainerAncestorTypes, getRequiredParentViolation, getUnmetRequirement, getUnmetRequirementInside } from '../requiredParent';

const MESSAGE = 'A Data Table must be placed inside a Data Context.';
const tableRequirement: IRequiredParent = { types: ['dataContext', 'datatableContext'], message: MESSAGE };
const getRequiredParent = (type: string): IRequiredParent | undefined => (type === 'datatable' ? tableRequirement : undefined);

const component = (id: string, type: string): IConfigurableFormComponent =>
  ({ id, type, propertyName: id }) as IConfigurableFormComponent;

/**
 * A flat markup as the designer keeps it: every component in `parents` points at its container, as listed in
 * `componentRelations`; `containerOwners` maps the containers of their own (a Tab, a Column) to their component.
 */
const markup = (
  components: IConfigurableFormComponent[],
  componentRelations: Record<string, string[]>,
  containerOwners: Record<string, string> = {},
): IFlatComponentsStructure => ({
  allComponents: Object.fromEntries(components.map((c) => [c.id, c])),
  componentRelations,
  parents: {
    ...containerOwners,
    ...Object.fromEntries(Object.entries(componentRelations).flatMap(([containerId, ids]) => ids.map((id) => [id, containerId]))),
  },
});

describe('getUnmetRequirement', () => {
  it('is met by any ancestor of an allowed type', () => {
    expect(getUnmetRequirement('datatable', ['panel', 'dataContext'], getRequiredParent)).toBeUndefined();
  });

  it('returns the requirement when no ancestor meets it', () => {
    expect(getUnmetRequirement('datatable', ['panel'], getRequiredParent)).toBe(tableRequirement);
  });

  it('ignores components without a requirement', () => {
    expect(getUnmetRequirement('textField', [], getRequiredParent)).toBeUndefined();
  });
});

describe('getContainerAncestorTypes', () => {
  const flat = markup(
    [component('ctx', 'dataContext'), component('tabs1', 'tabs'), component('panel1', 'panel')],
    { root: ['ctx'], ctx: ['tabs1'], tabA: ['panel1'], panel1: [] },
    { tabA: 'tabs1' },
  );

  it('starts with the container itself when it is a component', () => {
    expect(getContainerAncestorTypes(flat, 'panel1')).toEqual(['panel', 'tabs', 'dataContext']);
  });

  it('follows a container of its own, such as a tab, to its component', () => {
    expect(getContainerAncestorTypes(flat, 'tabA')).toEqual(['tabs', 'dataContext']);
  });

  it('is empty for the root of the form', () => {
    expect(getContainerAncestorTypes(flat, 'root')).toEqual([]);
  });
});

describe('getRequiredParentViolation', () => {
  it('finds a table in a panel on the root of the form', () => {
    const flat = markup([component('panel1', 'panel'), component('table1', 'datatable')], { root: ['panel1'], panel1: ['table1'] });
    expect(getRequiredParentViolation(flat, 'table1', getRequiredParent)).toBe(MESSAGE);
  });

  it('accepts a table nested anywhere inside a data context', () => {
    const flat = markup(
      [component('ctx', 'dataContext'), component('panel1', 'panel'), component('table1', 'datatable')],
      { root: ['ctx'], ctx: ['panel1'], panel1: ['table1'] },
    );
    expect(getRequiredParentViolation(flat, 'table1', getRequiredParent)).toBeUndefined();
  });

  it('follows containers of their own, such as tabs', () => {
    const flat = markup(
      [component('ctx', 'dataContext'), component('tabs1', 'tabs'), component('table1', 'datatable')],
      { root: ['ctx'], ctx: ['tabs1'], tabA: ['table1'] },
      { tabA: 'tabs1' },
    );
    expect(getRequiredParentViolation(flat, 'table1', getRequiredParent)).toBeUndefined();
  });

  it('ignores the children left behind by a deleted Data Context', () => {
    // deleting a component removes it from parents, its children stay in allComponents pointing at it
    const flat = markup([component('table1', 'datatable')], { root: [] }, { table1: 'ctx' });
    expect(getRequiredParentViolation(flat, 'table1', getRequiredParent)).toBeUndefined();
  });

  it('ignores a component inside itself', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const flat = markup([component('panel1', 'panel'), component('table1', 'datatable')], { panel1: ['table1', 'panel1'] });
    expect(getRequiredParentViolation(flat, 'table1', getRequiredParent)).toBeUndefined();
    error.mockRestore();
  });
});

describe('getUnmetRequirementInside', () => {
  it('finds a Data Table in a tab of a Tabs component as it was loaded, linked to the tab in `parents` only', () => {
    // tabs1 > tab1 > table, with no componentRelations entry for tabs1, as componentsTreeToFlatStructure leaves it
    const loaded = markup(
      [component('ctx', 'dataContext'), component('tabs1', 'tabs'), component('table', 'datatable')],
      { root: ['ctx'], ctx: ['tabs1'], tab1: ['table'] },
      { tab1: 'tabs1' },
    );

    expect(getUnmetRequirementInside(loaded, 'tabs1', [], getRequiredParent)).toBe(tableRequirement);
    expect(getUnmetRequirementInside(loaded, 'tabs1', ['dataContext'], getRequiredParent)).toBeUndefined();
    // the Data Context takes the Tabs and its Data Table along
    expect(getUnmetRequirementInside(loaded, 'ctx', [], getRequiredParent)).toBeUndefined();
  });

  const flat = markup(
    [component('panel1', 'panel'), component('tabs1', 'tabs'), component('table1', 'datatable'), component('ctx', 'dataContext'), component('table2', 'datatable')],
    { root: ['panel1', 'ctx'], panel1: ['tabs1'], tabs1: ['tabA'], tabA: ['table1'], ctx: ['table2'] },
  );

  it('finds a table nested inside the moved component, through containers of their own', () => {
    expect(getUnmetRequirementInside(flat, 'panel1', ['panel'], getRequiredParent)).toBe(tableRequirement);
  });

  it('is met when the container the component goes into is inside a data context', () => {
    expect(getUnmetRequirementInside(flat, 'panel1', ['panel', 'dataContext'], getRequiredParent)).toBeUndefined();
  });

  it('is met by a data context moved together with its table', () => {
    expect(getUnmetRequirementInside(flat, 'ctx', [], getRequiredParent)).toBeUndefined();
  });

  it('checks the moved component itself', () => {
    expect(getUnmetRequirementInside(flat, 'table2', ['panel'], getRequiredParent)).toBe(tableRequirement);
  });
});
