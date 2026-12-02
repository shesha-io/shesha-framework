import { IToolboxComponent, IToolboxComponentGroup } from '@/interfaces';
import { IConfigurableFormComponent, IFlatComponentsStructure, IFormSettings } from '@/providers/form/models';
import { FormDesignerArgs, FormDesignerInstance } from '../instance';
import { FormDesignerSubscriptionType } from '../models';

// validation and the form settings markup aren't what these tests are about, and need a full application to run
vi.mock('../formValidator', () => ({
  FormValidator: class {
    validateAllComponentsAsync = (): Promise<void> => Promise.resolve();

    validateFormSettingsAsync = (): Promise<never[]> => Promise.resolve([]);
  },
  NULL_DEPENDENCIES_CONTEXT: {},
}));
vi.mock('@/components/formDesigner/formSettings', () => ({ getFormSettingsFormMarkup: () => ({ components: [] }) }));

const MESSAGE = 'Data Table must be placed inside a Data Context.';

const toolboxComponent = (type: string, extra: Partial<IToolboxComponent> = {}): IToolboxComponent =>
  ({ type, name: type, isInput: false, icon: null, Factory: () => null, ...extra }) as unknown as IToolboxComponent;

const groups: IToolboxComponentGroup[] = [{
  name: 'Test',
  visible: true,
  components: [
    toolboxComponent('datatable', { requiredParent: { types: ['dataContext'], message: MESSAGE } }),
    toolboxComponent('dataContext'),
    toolboxComponent('panel'),
  ],
}];

const component = (id: string, type: string, parentId: string): IConfigurableFormComponent => ({ id, type, propertyName: id, parentId }) as IConfigurableFormComponent;

/** A Data Context holding a Panel, which holds a Data Table, next to an empty Panel on the form. */
const markup: IFlatComponentsStructure = {
  allComponents: {
    ctx: component('ctx', 'dataContext', 'root'),
    inner: component('inner', 'panel', 'ctx'),
    table: component('table', 'datatable', 'inner'),
    outer: component('outer', 'panel', 'root'),
  },
  componentRelations: { root: ['ctx', 'outer'], ctx: ['inner'], inner: ['table'], outer: [] },
  parents: { ctx: 'root', inner: 'ctx', table: 'inner', outer: 'root' },
};

const makeDesigner = (): FormDesignerInstance => new FormDesignerInstance({
  toolboxComponentGroups: groups,
  settingsComponents: [],
  formFlatMarkup: markup,
  formSettings: {} as IFormSettings,
  readOnly: false,
  formBuilderFactory: (() => ({})) as unknown as FormDesignerArgs['formBuilderFactory'],
  activeDevice: undefined,
} as unknown as FormDesignerArgs);

/** Counts the notifications of each type. */
const watch = (designer: FormDesignerInstance, ...types: FormDesignerSubscriptionType[]): Record<string, number> => {
  const counts: Record<string, number> = {};
  types.forEach((type) => {
    counts[type] = 0;
    designer.subscribe(type, () => {
      counts[type] = (counts[type] ?? 0) + 1;
    });
  });
  return counts;
};

describe('FormDesignerInstance dragging', () => {
  it('tells "dragging" subscribers when a drag starts and ends', () => {
    const designer = makeDesigner();
    const counts = watch(designer, 'dragging', 'drag-over');

    designer.startDragging('a');
    expect(designer.isDragging).toBe(true);
    expect(designer.overContainerId).toBe('a');

    designer.endDragging();
    expect(designer.isDragging).toBe(false);
    expect(designer.overContainerId).toBe('');
    expect(counts).toEqual({ 'dragging': 2, 'drag-over': 2 });
  });

  it('tells "drag-over" subscribers only when the container under the item changes', () => {
    const designer = makeDesigner();
    designer.startDragging('a');
    const counts = watch(designer, 'dragging', 'drag-over');

    designer.dragOver('a');
    designer.dragOver('b');
    designer.dragOver('b');
    designer.dragOver('a');

    expect(designer.overContainerId).toBe('a');
    expect(counts).toEqual({ 'dragging': 0, 'drag-over': 2 });
  });

  it('clears the container under the item when a new item is dropped', () => {
    const designer = makeDesigner();
    designer.startDraggingNewItem();
    designer.dragOver('a');
    const counts = watch(designer, 'drag-over');

    designer.endDraggingNewItem();

    expect(designer.hasDragged).toBe(false);
    expect(designer.overContainerId).toBe('');
    expect(counts['drag-over']).toBe(1);
  });
});

describe('FormDesignerInstance canDropInto', () => {
  it('lets a Data Table from the toolbox in only where a Data Context encloses the container', () => {
    const designer = makeDesigner();
    designer.startDraggingNewItem('datatable');

    expect(designer.canDropInto('inner')).toBe(true);
    expect(designer.canDropInto('ctx')).toBe(true);
    expect(designer.canDropInto('outer')).toBe(false);
    expect(designer.canDropInto('root')).toBe(false);
  });

  it('checks a component moved from the form by its type', () => {
    const designer = makeDesigner();
    designer.startDragging('inner', 'table');

    expect(designer.canDropInto('outer')).toBe(false);
    expect(designer.canDropInto('ctx')).toBe(true);
  });

  it('lets anything in when the dragged component has no required parent, or is unknown', () => {
    const designer = makeDesigner();
    designer.startDragging('root', 'outer');
    expect(designer.canDropInto('root')).toBe(true);

    designer.endDragging();
    designer.startDraggingNewItem();
    expect(designer.canDropInto('outer')).toBe(true);
  });

  it('knows a container added to the Data Context since the form loaded', () => {
    const designer = makeDesigner();
    designer.addComponent({ containerId: 'ctx', componentType: 'panel', index: 0 });
    const added = designer.state.formFlatMarkup.componentRelations['ctx']?.[0] ?? '';

    designer.startDraggingNewItem('datatable');
    expect(designer.canDropInto(added)).toBe(true);
  });

  it('knows a container moved into or out of the Data Context', () => {
    const designer = makeDesigner();
    designer.updateChildComponents({ containerId: 'ctx', componentIds: ['inner', 'outer'] });
    designer.updateChildComponents({ containerId: 'root', componentIds: ['ctx', 'inner'] });

    designer.startDraggingNewItem('datatable');
    expect(designer.canDropInto('outer')).toBe(true);
    expect(designer.canDropInto('inner')).toBe(false);
  });

  it('forgets the dragged component when the drag ends', () => {
    const designer = makeDesigner();
    designer.startDraggingNewItem('datatable');
    designer.endDraggingNewItem();

    expect(designer.canDropInto('outer')).toBe(true);
  });
});
