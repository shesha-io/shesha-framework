import { IRequiredParent } from '@/interfaces/formDesigner';
import { IConfigurableFormComponent, IFlatComponentsStructure } from '@/providers/form/models';
import { getContainerAncestors, getRequiredParentViolation, getUnmetRequirement, getUnmetRequirementInside, IContainerAncestor, RequiredParentDefinitionGetter } from '../requiredParent';

const MESSAGE = 'A Data Table must be placed inside a Data Context.';
const tableRequirement: IRequiredParent = { types: ['dataContext', 'datatableContext'], message: MESSAGE };
const getRequiredParent: RequiredParentDefinitionGetter = (type) => (type === 'datatable' ? { requiredParent: tableRequirement } : undefined);

/** Ancestors that are components, from their types. */
const of = (...types: string[]): IContainerAncestor[] => types.map((type) => ({ type }));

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
    expect(getUnmetRequirement('datatable', of('panel', 'dataContext'), getRequiredParent)).toBeUndefined();
  });

  it('returns the requirement when no ancestor meets it', () => {
    expect(getUnmetRequirement('datatable', of('panel'), getRequiredParent)).toBe(tableRequirement);
  });

  it('ignores components without a requirement', () => {
    expect(getUnmetRequirement('textField', [], getRequiredParent)).toBeUndefined();
  });
});

describe('getContainerAncestors', () => {
  const flat = markup(
    [component('ctx', 'dataContext'), component('tabs1', 'tabs'), component('panel1', 'panel')],
    { root: ['ctx'], ctx: ['tabs1'], tabA: ['panel1'], panel1: [] },
    { tabA: 'tabs1' },
  );

  it('starts with the container itself when it is a component', () => {
    expect(getContainerAncestors(flat, 'panel1', getRequiredParent)).toEqual(of('panel', 'tabs', 'dataContext'));
  });

  it('follows a container of its own, such as a tab, to its component', () => {
    expect(getContainerAncestors(flat, 'tabA', getRequiredParent)).toEqual(of('tabs', 'dataContext'));
  });

  it('is empty for the root of the form', () => {
    expect(getContainerAncestors(flat, 'root', getRequiredParent)).toEqual([]);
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
    expect(getUnmetRequirementInside(loaded, 'tabs1', of('dataContext'), getRequiredParent)).toBeUndefined();
    // the Data Context takes the Tabs and its Data Table along
    expect(getUnmetRequirementInside(loaded, 'ctx', [], getRequiredParent)).toBeUndefined();
  });

  const flat = markup(
    [component('panel1', 'panel'), component('tabs1', 'tabs'), component('table1', 'datatable'), component('ctx', 'dataContext'), component('table2', 'datatable')],
    { root: ['panel1', 'ctx'], panel1: ['tabs1'], tabs1: ['tabA'], tabA: ['table1'], ctx: ['table2'] },
  );

  it('finds a table nested inside the moved component, through containers of their own', () => {
    expect(getUnmetRequirementInside(flat, 'panel1', of('panel'), getRequiredParent)).toBe(tableRequirement);
  });

  it('is met when the container the component goes into is inside a data context', () => {
    expect(getUnmetRequirementInside(flat, 'panel1', of('panel', 'dataContext'), getRequiredParent)).toBeUndefined();
  });

  it('is met by a data context moved together with its table', () => {
    expect(getUnmetRequirementInside(flat, 'ctx', [], getRequiredParent)).toBeUndefined();
  });

  it('checks the moved component itself', () => {
    expect(getUnmetRequirementInside(flat, 'table2', of('panel'), getRequiredParent)).toBe(tableRequirement);
  });
});

describe('a container of its own as a required parent', () => {
  const TITLE_MESSAGE = 'A Header Title must be placed in the header of a Card or Panel.';
  const titleRequirement: IRequiredParent = { types: [{ type: 'card', container: 'header' }, { type: 'collapsiblePanel', container: 'header' }], message: TITLE_MESSAGE };
  const getTitleRequirement: RequiredParentDefinitionGetter = (type) => type === 'headerTitle'
    ? { requiredParent: titleRequirement }
    : type === 'card' ? { customContainerNames: ['header', 'content'] } : undefined;

  const card = { ...component('card1', 'card'), header: { id: 'cardHeader', components: [] }, content: { id: 'cardBody', components: [] } };
  const flat = markup(
    [card, component('layout1', 'container'), component('title1', 'headerTitle'), component('title2', 'headerTitle')],
    { root: ['card1'], cardHeader: ['layout1'], layout1: ['title1'], cardBody: ['title2'] },
    { cardHeader: 'card1', cardBody: 'card1' },
  );

  it('lists the container with its component', () => {
    expect(getContainerAncestors(flat, 'layout1', getTitleRequirement)).toEqual([{ type: 'container' }, { type: 'card', container: 'header' }, { type: 'card' }]);
    expect(getContainerAncestors(flat, 'cardBody', getTitleRequirement)).toEqual([{ type: 'card', container: 'content' }, { type: 'card' }]);
  });

  it('accepts a header title anywhere in a card header', () => {
    expect(getRequiredParentViolation(flat, 'title1', getTitleRequirement)).toBeUndefined();
  });

  it('refuses a header title in the body of a card', () => {
    expect(getRequiredParentViolation(flat, 'title2', getTitleRequirement)).toBe(TITLE_MESSAGE);
    expect(getUnmetRequirementInside(flat, 'title1', getContainerAncestors(flat, 'cardBody', getTitleRequirement), getTitleRequirement)).toBe(titleRequirement);
  });

  it('is not met by the component alone, outside the named container', () => {
    expect(getUnmetRequirement('headerTitle', of('card'), getTitleRequirement)).toBe(titleRequirement);
  });

  it('ignores properties that are not registered containers', () => {
    const cardWithStray = { ...card, stray: { id: 'strayBox', components: [] } };
    const stray = markup([cardWithStray, component('title3', 'headerTitle')], { root: ['card1'], strayBox: ['title3'] }, { strayBox: 'card1' });
    expect(getContainerAncestors(stray, 'strayBox', getTitleRequirement)).toEqual([{ type: 'card' }]);
    expect(getRequiredParentViolation(stray, 'title3', getTitleRequirement)).toBe(TITLE_MESSAGE);
  });

  it('checks the header of a moved card', () => {
    expect(getUnmetRequirementInside(flat, 'card1', [], getTitleRequirement)).toBe(titleRequirement);
    const withoutBodyTitle = markup(
      [card, component('layout1', 'container'), component('title1', 'headerTitle')],
      { root: ['card1'], cardHeader: ['layout1'], layout1: ['title1'] },
      { cardHeader: 'card1', cardBody: 'card1' },
    );
    expect(getUnmetRequirementInside(withoutBodyTitle, 'card1', [], getTitleRequirement)).toBeUndefined();
  });
});
