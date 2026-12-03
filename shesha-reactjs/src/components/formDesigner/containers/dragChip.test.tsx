import { render } from '@testing-library/react';
import { IToolboxComponentBase } from '@/interfaces';
import { DragChip, hideDragImage } from './dragChip';

const component = {
  type: 'button',
  name: 'Button',
  icon: <span data-testid="chip-icon" />,
  tooltip: 'Runs an action',
} as unknown as IToolboxComponentBase;

const chip = (): HTMLElement | null => document.body.querySelector<HTMLElement>('.sha-toolbox-component')?.parentElement ?? null;

describe('DragChip', () => {
  it('renders the toolbox item into the body, without the tooltip icon', () => {
    const { container } = render(<DragChip component={component} x={0} y={0} />);

    // portalled out of the component tree, next to the other body children
    expect(container.childElementCount).toBe(0);
    const item = document.body.querySelector('.sha-toolbox-component');
    expect(item?.textContent).toContain('Button');
    expect(item?.querySelector('[data-testid="chip-icon"]')).not.toBeNull();
    expect(item?.querySelector('.anticon-info-circle')).toBeNull();
  });

  it('sits next to the pointer', () => {
    render(<DragChip component={component} x={100} y={50} />);

    expect(chip()?.style.transform).toBe('translate(112px, 62px)');
  });

  it('shows the warning under the item, only when there is one', () => {
    const { rerender } = render(<DragChip component={component} x={0} y={0} />);
    expect(chip()?.querySelector('.anticon-stop')).toBeNull();

    rerender(<DragChip component={component} x={0} y={0} warning="Data Table must be placed inside a Data Context." />);
    expect(chip()?.textContent).toContain('Data Table must be placed inside a Data Context.');
    expect(chip()?.querySelector('.anticon-stop')).not.toBeNull();
  });
});

describe('hideDragImage', () => {
  it('gives the drag some data and a picture that shows nothing', () => {
    const dataTransfer = { setData: vi.fn(), setDragImage: vi.fn() } as unknown as DataTransfer;

    hideDragImage(dataTransfer);

    expect(dataTransfer.setData).toHaveBeenCalledWith('Text', '');
    expect(dataTransfer.setDragImage).toHaveBeenCalledWith(expect.any(HTMLImageElement), 0, 0);
  });
});
