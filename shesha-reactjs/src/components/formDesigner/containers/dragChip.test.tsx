import { render } from '@testing-library/react';
import { IToolboxComponentBase } from '@/interfaces';
import { DragChip } from './dragChip';

const component = {
  type: 'button',
  name: 'Button',
  icon: <span data-testid="chip-icon" />,
  tooltip: 'Runs an action',
} as unknown as IToolboxComponentBase;

describe('DragChip', () => {
  it('renders the toolbox item into the body, without the tooltip icon', () => {
    const { container } = render(<DragChip component={component} />);

    // portalled out of the component tree, next to the other body children
    expect(container.childElementCount).toBe(0);
    const chip = document.body.querySelector('.sha-toolbox-component');
    expect(chip?.textContent).toContain('Button');
    expect(chip?.querySelector('[data-testid="chip-icon"]')).not.toBeNull();
    expect(chip?.querySelector('.anticon-info-circle')).toBeNull();
  });

  it('passes its element to the ref', () => {
    let element: HTMLDivElement | null = null;
    const setElement = (el: HTMLDivElement | null): void => {
      element = el;
    };
    render(<DragChip component={component} ref={setElement} />);

    expect(element).not.toBeNull();
    expect(element!.parentElement).toBe(document.body);
  });
});
