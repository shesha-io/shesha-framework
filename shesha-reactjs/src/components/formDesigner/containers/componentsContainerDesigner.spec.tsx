import { render } from '@testing-library/react';
import { ComponentsContainerDesigner } from './componentsContainerDesigner';

const childIds = vi.hoisted(() => ({ current: [] as string[] }));
const isLastOneDragged = vi.hoisted(() => ({ current: false }));

vi.mock('@/providers/formDesigner', () => ({
  useFormDesigner: () => ({ hasDragged: false, updateChildComponents: vi.fn(), addComponent: vi.fn(), addDataProperty: vi.fn() }),
  useFormDesignerIsDragged: () => isLastOneDragged.current,
  useFormDesignerReadOnly: () => false,
}));
vi.mock('@/providers/form', () => ({ ShaForm: { useChildComponentIds: () => childIds.current } }));
vi.mock('@/providers/parentProvider', () => ({ useParent: () => ({ subFormIdPrefix: undefined }) }));
vi.mock('../configurableFormComponent', () => ({
  ConfigurableFormComponent: ({ id }: { id: string }) => <div data-testid="component">{id}</div>,
}));
vi.mock('./containerFrame', () => ({ ContainerFrame: ({ name }: { name: string }) => <div data-testid="frame">{name}</div> }));
vi.mock('./useDesignerSortable', () => ({ useDesignerSortable: () => ({}) }));
vi.mock('../dataSourceTree', () => ({ isToolboxDroppableDataItem: () => false }));
vi.mock('../toolboxComponents', () => ({ isToolboxDroppableComponent: () => false }));

const hint = (container: HTMLElement): Element | null => container.querySelector('.sha-drop-hint-container');

describe('ComponentsContainerDesigner', () => {
  beforeEach(() => {
    childIds.current = [];
    isLastOneDragged.current = false;
  });

  it('shows the drop hint in an empty container', () => {
    const { container } = render(<ComponentsContainerDesigner containerId="c1" showHintWhenEmpty />);

    expect(hint(container)?.textContent).toBe('Drag and Drop form component');
  });

  it('shows no drop hint when it is turned off', () => {
    const { container } = render(<ComponentsContainerDesigner containerId="c1" showHintWhenEmpty={false} />);

    expect(hint(container)).toBeNull();
  });

  it('shows the components of the container, without the hint', () => {
    childIds.current = ['a', 'b'];
    const { container, getAllByTestId } = render(<ComponentsContainerDesigner containerId="c1" showHintWhenEmpty />);

    expect(getAllByTestId('component').map((c) => c.textContent)).toEqual(['a', 'b']);
    expect(hint(container)).toBeNull();
  });

  it('keeps the hint after the last component while it is dragged out', () => {
    childIds.current = ['a'];
    isLastOneDragged.current = true;
    const { container } = render(<ComponentsContainerDesigner containerId="c1" showHintWhenEmpty />);

    const list = hint(container)?.parentElement;
    expect(list?.lastElementChild).toBe(hint(container));
    expect(list?.firstElementChild?.textContent).toBe('a');
  });

  it('puts the frame of a named container into its wrapper, with the drop list a direct child of the wrapper', () => {
    const { container, getByTestId } = render(<ComponentsContainerDesigner containerId="c1" name="tabs1 > Details" />);

    const wrapper = container.querySelector('.sha-components-container');
    expect(getByTestId('frame').parentElement).toBe(wrapper);
    expect(container.querySelector('.sha-components-container-inner')?.parentElement).toBe(wrapper);
  });

  it('wraps the drop list for the frame when the container has no wrapper of its own', () => {
    const { container, getByTestId } = render(<ComponentsContainerDesigner containerId="c1" name="form" noDefaultStyling />);

    expect(container.querySelector('.sha-components-container')).toBeNull();
    expect(getByTestId('frame').nextElementSibling?.querySelector('.sha-drop-hint-container')).not.toBeNull();
  });
});
