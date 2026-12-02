import { ContainerDirection, ItemsAlign } from '@/components/formDesigner/common/interfaces';
import { ICommonContainerProps } from './interfaces';

/** Direction the items of a container are laid out in, read from its layout settings. */
export const getItemsDirection = (container: Pick<ICommonContainerProps, 'display' | 'flexDirection' | 'gridColumnsCount'>): ContainerDirection => {
  const { display, flexDirection, gridColumnsCount } = container;
  if (display === 'flex')
    return (flexDirection ?? '').startsWith('column') ? 'vertical' : 'horizontal';
  if (display === 'grid' || display === 'inline-grid')
    return (gridColumnsCount ?? 0) > 1 ? 'horizontal' : 'vertical';
  return 'vertical';
};

/**
 * Where along its main axis a flex container puts a single item, from its `justify-content` (`undefined` when it isn't a
 * flex container). `start`, `end`, `left` and `right` keep their place in a reversed direction; the others swap ends.
 */
export const getItemsAlign = (container: Pick<ICommonContainerProps, 'display' | 'flexDirection' | 'justifyContent'>): ItemsAlign | undefined => {
  if (container.display !== 'flex') return undefined;
  const flexDirection = container.flexDirection ?? '';
  const reversed = flexDirection.endsWith('-reverse');
  switch (container.justifyContent) {
    case 'center':
    case 'safecenter':
    case 'unsafecenter':
    case 'space-around':
    case 'space-evenly':
      return 'center';
    case 'start':
    case 'left':
      return 'start';
    case 'end':
      return 'end';
    case 'right':
      // left and right only apply along a row
      return flexDirection.startsWith('column') ? 'start' : 'end';
    case 'flex-end':
      return reversed ? 'start' : 'end';
    default:
      return reversed ? 'end' : 'start';
  }
};
