import { ItemInterface, ReactSortableProps } from 'react-sortablejs';
import { SortableEvent } from 'sortablejs';
import { useFormDesigner } from '@/providers/formDesigner';
import { isDefined } from '@/utils/nullables';
import { hideDragImage } from './dragChip';

type DesignerSortableProps = Pick<ReactSortableProps<ItemInterface>, 'onStart' | 'onEnd' | 'onChange' | 'setData' | 'group'>;

/**
 * The drag and drop props of a container in the designer: they tell the designer what is dragged and where to, and refuse
 * a component that would miss its required parent in the container.
 * `markupContainerId`: the id of the container in the form markup, without the prefix of a subform.
 * `childIds`: the ids of the components in the container, in their order.
 */
export const useDesignerSortable = (containerId: string, markupContainerId: string, childIds: string[]): DesignerSortableProps => {
  const formDesigner = useFormDesigner();

  return {
    onStart: (evt: SortableEvent) => {
      formDesigner.startDragging(containerId, isDefined(evt.oldIndex) ? childIds[evt.oldIndex] : undefined);
    },
    onEnd: () => {
      formDesigner.endDragging();
    },
    // SortableJS calls onChange on the container the item has just moved into, the one it comes from included
    onChange: () => {
      formDesigner.dragOver(containerId);
    },
    // the drag chip shows the dragged component instead of the browser's picture
    setData: hideDragImage,
    group: {
      name: 'shared',
      // SortableJS asks the container under the pointer; when it refuses, the dragged component can't go in
      put: () => formDesigner.askToDropInto(containerId, markupContainerId),
    },
  };
};
