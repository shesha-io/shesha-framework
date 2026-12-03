import classNames from 'classnames';
import ConditionalWrap from '@/components/conditionalWrapper';
import { ConfigurableFormComponent } from '../configurableFormComponent';
import { FC, PropsWithChildren, useMemo, useState } from 'react';
import { IComponentsContainerProps } from './componentsContainer';
import { ItemInterface, ReactSortable } from 'react-sortablejs';
import { TOOLBOX_COMPONENT_DROPPABLE_KEY, TOOLBOX_DATA_ITEM_DROPPABLE_KEY } from '@/providers/form/models';
import { ShaForm } from '@/providers/form';
import { useFormDesigner, useFormDesignerReadOnly } from '@/providers/formDesigner';
import { useStyles } from '../styles/styles';
import { useParent } from '@/providers/parentProvider';
import _ from 'lodash';
import { isToolboxDroppableDataItem } from '../dataSourceTree';
import { isToolboxDroppableComponent } from '../toolboxComponents';
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';
import Sortable, { SortableEvent } from 'sortablejs';
import { ContainerFrame, getDropContainerId } from './containerFrame';
import { hideDragImage } from './dragChip';

export const ComponentsContainerDesigner: FC<PropsWithChildren<IComponentsContainerProps>> = (props) => {
  const {
    containerId,
    children,
    direction = 'vertical',
    dropDirection = direction,
    className,
    render,
    itemsLimit = -1,
    wrapperStyle,
    style,
    noDefaultStyling,
    emptyInsertThreshold,
    showHintWhenEmpty = true,
    additionalDomProperties,
    name,
  } = props;

  const { styles } = useStyles();
  const parent = useParent();

  const readOnly = useFormDesignerReadOnly();

  const formDesigner = useFormDesigner();
  const { updateChildComponents, addComponent, addDataProperty, startDragging, dragOver, endDragging } = formDesigner;

  // the id the container has in the form markup, without the prefix of a subform
  const markupContainerId = containerId.replace(`${parent.subFormIdPrefix}.`, '');
  const childIds = ShaForm.useChildComponentIds(markupContainerId);

  const componentsMapped = useMemo<ItemInterface[]>(() => {
    return childIds.map<ItemInterface>((id) => ({
      id: id,
    }));
  }, [childIds]);

  const onSetList = (newState: ItemInterface[]): void => {
    if (!formDesigner.hasDragged) return;

    if (!isNaN(itemsLimit) && itemsLimit && newState.length === Math.round(itemsLimit) + 1) {
      return;
    }

    const chosen = newState.some((item) => item.chosen === true);
    if (chosen) return;

    const newDataItemIndex = newState.findIndex((item) => item['type'] === TOOLBOX_DATA_ITEM_DROPPABLE_KEY);
    if (newDataItemIndex > -1) {
      // dropped data item
      const draggedItem = newState[newDataItemIndex];
      if (isToolboxDroppableDataItem(draggedItem)) {
        addDataProperty({
          propertyMetadata: draggedItem.metadata,
          containerId,
          index: newDataItemIndex,
        });
      }
    } else {
      const newComponentIndex = newState.findIndex((item) => item['type'] === TOOLBOX_COMPONENT_DROPPABLE_KEY);
      if (newComponentIndex > -1) {
        // add new component
        const toolboxComponent = newState[newComponentIndex];
        if (isToolboxDroppableComponent(toolboxComponent)) {
          addComponent({
            containerId,
            componentType: toolboxComponent.id.toString(),
            index: newComponentIndex,
          });
        }
      } else {
        // reorder existing components
        let isModified = componentsMapped.length !== newState.length;

        if (!isModified) {
          for (let i = 0; i < componentsMapped.length; i++) {
            const oldItem = componentsMapped[i];
            const newItem = newState[i];
            if (isDefined(oldItem) && isDefined(newItem) && oldItem.id !== newItem.id) {
              isModified = true;
              break;
            }
          }
        }

        if (isModified) {
          const newIds = newState.map<string>((item) => item.id.toString());
          updateChildComponents({ containerId, componentIds: newIds });
        }
      }
    }
  };

  const handleMove = (evt: Sortable.MoveEvent): boolean => {
    dragOver(getDropContainerId(evt));
    return true;
  };

  // the component being dragged out of this container
  const [draggedId, setDraggedId] = useState<string>();

  const onDragStart = (evt: SortableEvent): void => {
    const id = isDefined(evt.oldIndex) ? childIds[evt.oldIndex] : undefined;
    startDragging(containerId, id);
    setDraggedId(id);
  };

  const onDragEnd = (): void => {
    endDragging();
    setDraggedId(undefined);
  };

  const renderedComponents = childIds.map((id) => (
    <ConfigurableFormComponent id={id} key={id} />
  ));
  // without components, or while its last one is dragged out, the container is empty and shows its drop hint
  const isEmpty = childIds.length === 0 || (childIds.length === 1 && childIds[0] === draggedId && typeof render !== 'function');

  return (
    <ConditionalWrap
      condition={noDefaultStyling !== true}
      wrap={(content) => (
        <div className={classNames(styles.shaComponentsContainer, direction, className)} style={wrapperStyle}>
          {content}
        </div>
      )}
    >
      <ConditionalWrap
        condition={!isNullOrWhiteSpace(name)}
        wrap={(content) => (
          <div style={{ position: 'relative' }} data-sha-c-id={containerId}>
            <ContainerFrame containerId={containerId} name={name ?? ''} />
            {content}
          </div>
        )}
      >
        <ReactSortable
          key={dropDirection}
          disabled={readOnly}
          onStart={onDragStart}
          onEnd={onDragEnd}
          onMove={handleMove}
          setData={hideDragImage}
          list={componentsMapped}
          setList={onSetList}
          fallbackOnBody={true}
          swapThreshold={0.5}
          invertSwap={true}
          group={{
            name: 'shared',
            // SortableJS asks the container under the pointer; when it refuses, the dragged component can't go in
            put: () => formDesigner.askToDropInto(containerId, markupContainerId),
          }}
          sort={true}
          draggable={`.${styles.shaComponent}`}
          animation={75}
          ghostClass={dropDirection === 'horizontal' ? styles.shaSortableGhostBarVertical : styles.shaSortableGhostBarHorizontal}
          // an empty container's hint is in its drop list, so the pointer is over the list already; reaching further would
          // pull the item away from the container around it, then back again on the next dragover
          emptyInsertThreshold={emptyInsertThreshold ?? (showHintWhenEmpty ? 0 : 20)}
          handle={`.${styles.componentDragHandle}`}
          scroll={true}
          bubbleScroll={true}
          direction={dropDirection}
          className={noDefaultStyling === true ? '' : styles.shaComponentsContainerInner}
          style={style}
          {...additionalDomProperties}
        >
          {/*
            The hint is a child of the drop list that can't be dragged, so SortableJS treats an empty container like one with
            components in it: the line goes next to the hint, and the hint stays where it is. A component being dragged out
            stays in the list until the drop, with the hint after it: SortableJS may have moved it into another container by
            the time React renders, and React can always append, but can't insert before it there.
          */}
          {isEmpty && showHintWhenEmpty
            ? [...renderedComponents, <div key="drop-hint" className={styles.shaDropHintContainer}><div className={styles.shaDropHint}>Drag and Drop form component</div></div>]
            : typeof render === 'function' ? render(renderedComponents) : renderedComponents}
        </ReactSortable>
      </ConditionalWrap>
      {children}
    </ConditionalWrap>
  );
};
