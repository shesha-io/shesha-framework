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
  it('tells "dragOver" subscribers when a drag starts and ends', () => {
    const designer = makeDesigner();
    const counts = watch(designer, 'dragOver');

    designer.startDragging('a');
    expect(designer.isDragging).toBe(true);
    expect(designer.overContainerId).toBe('a');

    designer.endDragging();
    expect(designer.isDragging).toBe(false);
    expect(designer.overContainerId).toBe('');
    expect(counts).toEqual({ dragOver: 2 });
  });

  it('tells "dragOver" subscribers only when the container under the item changes', () => {
    const designer = makeDesigner();
    designer.startDragging('a');
    const counts = watch(designer, 'dragOver');

    designer.dragOver('a');
    designer.dragOver('b');
    designer.dragOver('b');
    designer.dragOver('a');

    expect(designer.overContainerId).toBe('a');
    expect(counts).toEqual({ dragOver: 2 });
  });

  it('clears the container under the item when a new item is dropped', () => {
    const designer = makeDesigner();
    designer.startDraggingNewItem();
    designer.dragOver('a');
    const counts = watch(designer, 'dragOver');

    designer.endDraggingNewItem();

    expect(designer.hasDragged).toBe(false);
    expect(designer.overContainerId).toBe('');
    expect(counts['dragOver']).toBe(1);
  });
});

describe('FormDesignerInstance askToDropInto', () => {
  it('lets a Data Table from the toolbox in only where a Data Context encloses the container', () => {
    const designer = makeDesigner();
    designer.startDraggingNewItem('datatable');

    expect(designer.askToDropInto('inner')).toBe(true);
    expect(designer.askToDropInto('ctx')).toBe(true);
    expect(designer.askToDropInto('outer')).toBe(false);
    expect(designer.askToDropInto('root')).toBe(false);
  });

  it('checks a component moved from the form by its type', () => {
    const designer = makeDesigner();
    designer.startDragging('inner', 'table');

    expect(designer.askToDropInto('outer')).toBe(false);
    expect(designer.askToDropInto('ctx')).toBe(true);
  });

  it('refuses to move a container out of the Data Context with a Data Table inside it', () => {
    const designer = makeDesigner();
    designer.startDragging('ctx', 'inner');
    designer.startDragOver();

    expect(designer.askToDropInto('outer')).toBe(false);
    expect(designer.refusedDrop).toEqual({ containerId: 'outer', message: MESSAGE });
    expect(designer.askToDropInto('ctx')).toBe(true);
  });

  it('lets a Data Context move anywhere with its Data Table', () => {
    const designer = makeDesigner();
    designer.startDragging('root', 'ctx');

    expect(designer.askToDropInto('outer')).toBe(true);
  });

  it('lets anything in when the dragged component has no required parent, or is unknown', () => {
    const designer = makeDesigner();
    designer.startDragging('root', 'outer');
    expect(designer.askToDropInto('root')).toBe(true);

    designer.endDragging();
    designer.startDraggingNewItem();
    expect(designer.askToDropInto('outer')).toBe(true);
  });

  it('knows a container added to the Data Context since the form loaded', () => {
    const designer = makeDesigner();
    designer.addComponent({ containerId: 'ctx', componentType: 'panel', index: 0 });
    const added = designer.state.formFlatMarkup.componentRelations['ctx']?.[0] ?? '';

    designer.startDraggingNewItem('datatable');
    expect(designer.askToDropInto(added)).toBe(true);
  });

  it('knows a container moved into or out of the Data Context', () => {
    const designer = makeDesigner();
    designer.updateChildComponents({ containerId: 'ctx', componentIds: ['inner', 'outer'] });
    designer.updateChildComponents({ containerId: 'root', componentIds: ['ctx', 'inner'] });

    designer.startDraggingNewItem('datatable');
    expect(designer.askToDropInto('outer')).toBe(true);
    expect(designer.askToDropInto('inner')).toBe(false);
  });

  it('forgets the dragged component when the drag ends', () => {
    const designer = makeDesigner();
    designer.startDraggingNewItem('datatable');
    designer.endDraggingNewItem();

    expect(designer.askToDropInto('outer')).toBe(true);
  });
});

describe('FormDesignerInstance refusedDrop', () => {
  it('shows why the container under the pointer refused the dragged component', () => {
    const designer = makeDesigner();
    designer.startDraggingNewItem('datatable');
    const counts = watch(designer, 'dragOver');

    designer.startDragOver();
    designer.askToDropInto('outer');

    expect(designer.refusedDrop).toEqual({ containerId: 'outer', message: MESSAGE });
    expect(counts['dragOver']).toBe(1);
  });

  it('keeps the container under the pointer when the ones around it are asked next', () => {
    const designer = makeDesigner();
    designer.startDraggingNewItem('datatable');

    designer.startDragOver();
    designer.askToDropInto('outer');
    designer.askToDropInto('root');

    expect(designer.refusedDrop?.containerId).toBe('outer');
  });

  it('clears the refusal when the container under the pointer takes the item', () => {
    const designer = makeDesigner();
    designer.startDraggingNewItem('datatable');
    designer.startDragOver();
    designer.askToDropInto('outer');

    designer.startDragOver();
    designer.askToDropInto('inner');

    expect(designer.refusedDrop).toBeUndefined();
  });

  it('clears the refusal when no container is asked, over the one that holds the item', () => {
    const designer = makeDesigner();
    designer.startDragging('inner', 'table');
    designer.startDragOver();
    designer.askToDropInto('outer');

    designer.startDragOver();
    expect(designer.refusedDrop).toBeDefined();
    designer.startDragOver();
    expect(designer.refusedDrop).toBeUndefined();
  });

  it('clears the refusal when the drag ends', () => {
    const designer = makeDesigner();
    designer.startDragging('inner', 'table');
    designer.startDragOver();
    designer.askToDropInto('outer');

    designer.endDragging();
    expect(designer.refusedDrop).toBeUndefined();
  });

  it('shows the refused container by the id it has in the designer', () => {
    const designer = makeDesigner();
    designer.startDraggingNewItem('datatable');
    designer.startDragOver();

    expect(designer.askToDropInto('sub.outer', 'outer')).toBe(false);
    expect(designer.refusedDrop?.containerId).toBe('sub.outer');
  });
});

describe('FormDesignerInstance dragPointer', () => {
  it('follows the pointer on every dragover, and tells only when it moves', () => {
    const designer = makeDesigner();
    designer.startDraggingNewItem('datatable');
    const counts = watch(designer, 'drag-pointer', 'dragOver');

    designer.startDragOver({ x: 10, y: 20 });
    designer.startDragOver({ x: 10, y: 20 });
    designer.startDragOver({ x: 11, y: 20 });

    expect(designer.dragPointer).toEqual({ x: 11, y: 20 });
    expect(designer.draggedType).toBe('datatable');
    expect(counts).toEqual({ 'drag-pointer': 2, 'dragOver': 0 });
  });

  it('forgets the pointer when the item leaves the designer, and when the drag ends', () => {
    const designer = makeDesigner();
    designer.startDragging('inner', 'table');
    designer.startDragOver({ x: 1, y: 2 });

    designer.leaveDesigner();
    expect(designer.dragPointer).toBeUndefined();

    designer.startDragOver({ x: 3, y: 4 });
    designer.endDragging();
    expect(designer.dragPointer).toBeUndefined();
  });
});

describe('FormDesignerInstance leaveDesigner', () => {
  it('clears the container under the pointer and its refusal, so no frame is left behind', () => {
    const designer = makeDesigner();
    designer.startDraggingNewItem('datatable');
    designer.dragOver('outer');
    designer.startDragOver({ x: 1, y: 2 });
    designer.askToDropInto('outer');
    expect(designer.refusedDrop?.containerId).toBe('outer');

    designer.leaveDesigner();

    expect(designer.overContainerId).toBe('');
    expect(designer.refusedDrop).toBeUndefined();
  });
});
