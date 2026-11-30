import { createRef, FC, RefObject } from 'react';
import { render, renderHook } from '@testing-library/react';
import Sortable from 'sortablejs';
import { DropContainerElement, DropContainerElementProvider, useDropContainerElementState } from './dropTargetContext';

const canvas = vi.hoisted(() => ({ zoom: 100 }));
vi.mock('@/providers/canvas', () => ({ useCanvasStateOrUndefined: () => canvas }));

describe('useDropContainerElementState', () => {
  afterEach(() => {
    canvas.zoom = 100;
  });

  it('scales the empty insert threshold with the canvas zoom, as SortableJS measures it on screen', () => {
    canvas.zoom = 50;
    const { result } = renderHook(() => useDropContainerElementState('c1', 'vertical', 8));
    expect(result.current.emptyInsertThreshold).toBe(4);
  });

  it('keeps at least one pixel', () => {
    canvas.zoom = 5;
    const { result } = renderHook(() => useDropContainerElementState('c1', 'vertical', 8));
    expect(result.current.emptyInsertThreshold).toBe(1);
  });

  it('keeps no threshold at any zoom', () => {
    canvas.zoom = 50;
    const { result } = renderHook(() => useDropContainerElementState('c1', 'vertical', 0));
    expect(result.current.emptyInsertThreshold).toBe(0);
  });

  it('leaves it out when the container sets none', () => {
    const { result } = renderHook(() => useDropContainerElementState('c1', 'vertical'));
    expect(result.current.emptyInsertThreshold).toBeUndefined();
  });
});

describe('DropContainerElement', () => {
  const Container: FC<{ threshold: number; elementRef: RefObject<HTMLDivElement | null> }> = ({ threshold, elementRef }) => (
    <DropContainerElementProvider value={{ label: 'Panel', frame: 'container', direction: 'vertical', emptyInsertThreshold: threshold }}>
      <DropContainerElement ref={elementRef} />
    </DropContainerElementProvider>
  );

  it('passes the ref on to the element', () => {
    const elementRef = createRef<HTMLDivElement>();
    render(<Container threshold={8} elementRef={elementRef} />);
    expect(elementRef.current?.getAttribute('data-sha-drop-label')).toBe('Panel');
  });

  it('updates the threshold of its Sortable when the zoom changes, which react-sortablejs does not', () => {
    const elementRef = createRef<HTMLDivElement>();
    const { rerender } = render(<Container threshold={8} elementRef={elementRef} />);
    const element = elementRef.current;
    if (!element) throw new Error('not rendered');
    const sortable = Sortable.create(element, { emptyInsertThreshold: 8 });

    rerender(<Container threshold={4} elementRef={elementRef} />);
    expect(sortable.option('emptyInsertThreshold')).toBe(4);
    sortable.destroy();
  });
});
