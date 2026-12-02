import { IFlatComponentsStructure, IFormSettings } from '@/providers/form/models';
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

const makeDesigner = (): FormDesignerInstance => new FormDesignerInstance({
  toolboxComponentGroups: [],
  settingsComponents: [],
  formFlatMarkup: { allComponents: {}, componentRelations: { root: [] }, parents: {} } as IFlatComponentsStructure,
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
