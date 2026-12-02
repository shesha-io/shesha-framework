import classNames from 'classnames';
import ConditionalWrap from '@/components/conditionalWrapper';
import { ConfigurableFormComponent } from '../configurableFormComponent';
import { FC, PropsWithChildren, ReactNode, useMemo, useRef } from 'react';
import { IComponentsContainerProps } from './componentsContainer';
import { ItemInterface, ReactSortable } from 'react-sortablejs';
import { TOOLBOX_COMPONENT_DROPPABLE_KEY, TOOLBOX_DATA_ITEM_DROPPABLE_KEY } from '@/providers/form/models';
import { ShaForm } from '@/providers/form';
import { useFormDesigner, useFormDesignerHasDragged, useFormDesignerReadOnly } from '@/providers/formDesigner';
import { useStyles } from '../styles/styles';
import { useParent } from '@/providers/parentProvider';
import _ from 'lodash';
import { isToolboxDroppableDataItem } from '../dataSourceTree';
import { isToolboxDroppableComponent } from '../toolboxComponents';
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';
import Sortable from 'sortablejs';
import { COMPONENT_TYPE_ATTR, setComponentDragImage } from '../dragDrop/dragChip';
import { useFormDesignerComponentGetter } from '@/providers/form/hooks';
import { ContainerFrame } from './containerFrame';

export const ComponentsContainerDesigner: FC<PropsWithChildren<IComponentsContainerProps>> = (props) => {
  const {
    containerId,
    children,
    direction = 'vertical',
    className,
    render,
    itemsLimit = -1,
    wrapperStyle,
    style,
    noDefaultStyling,
    emptyInsertThreshold = 20,
    showHintWhenEmpty = true,
    additionalDomProperties,
    name,
  } = props;

  const containerRef = useRef<HTMLDivElement>(null);

  const { styles } = useStyles();
  const parent = useParent();

  const readOnly = useFormDesignerReadOnly();

  const hasDragged = useFormDesignerHasDragged();
  const { updateChildComponents, addComponent, addDataProperty, startDragging, dragOver, endDragging } = useFormDesigner();

  const childIds = ShaForm.useChildComponentIds(containerId.replace(`${parent.subFormIdPrefix}.`, ''));

  const componentsMapped = useMemo<ItemInterface[]>(() => {
    return childIds.map<ItemInterface>((id) => ({
      id: id,
    }));
  }, [childIds]);

  const onSetList = (newState: ItemInterface[]): void => {
    if (!hasDragged) return;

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
    const cid = evt.to.parentElement?.getAttribute('data-sha-c-id') ?? '';
    dragOver(cid);
    return true;
  };

  const onDragStart = (): void => {
    startDragging(containerId);
  };

  const getToolboxComponent = useFormDesignerComponentGetter();
  const setDragImage = (dataTransfer: DataTransfer, dragEl: HTMLElement): void => {
    const type = dragEl.getAttribute(COMPONENT_TYPE_ATTR) ?? '';
    const toolboxComponent = getToolboxComponent(type);
    setComponentDragImage(dataTransfer, toolboxComponent?.icon, toolboxComponent?.name ?? type);
  };

  const onDragEnd = (): void => {
    endDragging();
  };

  const renderComponents = (): ReactNode => {
    const renderedComponents = childIds.map((id) => (
      <ConfigurableFormComponent id={id} key={id} />
    ));

    return typeof render === 'function' ? render(renderedComponents) : renderedComponents;
  };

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
          <div ref={containerRef} style={{ position: 'relative' }} data-sha-c-id={containerId}>
            <ContainerFrame containerId={containerId} name={name ?? ''} />
            {content}
          </div>
        )}
      >
        {childIds.length === 0 && showHintWhenEmpty && <div className={styles.shaDropHintContainer}><div className={styles.shaDropHint}>Drag and Drop form component</div></div>}
        <ReactSortable
          disabled={readOnly}
          onStart={onDragStart}
          onEnd={onDragEnd}
          onMove={handleMove}
          setData={setDragImage}
          list={componentsMapped}
          setList={onSetList}
          fallbackOnBody={true}
          swapThreshold={0.5}
          invertSwap={true}
          group={{
            name: 'shared',
          }}
          sort={true}
          draggable={`.${styles.shaComponent}`}
          animation={75}
          ghostClass={direction === 'horizontal' ? styles.shaSortableGhostBarVertical : styles.shaSortableGhostBarHorizontal}
          emptyInsertThreshold={emptyInsertThreshold}
          handle={`.${styles.componentDragHandle}`}
          scroll={true}
          bubbleScroll={true}
          direction={direction} // {getSortableDirection}
          className={noDefaultStyling === true ? '' : styles.shaComponentsContainerInner}
          style={style}
          {...additionalDomProperties}
        >
          {renderComponents()}
        </ReactSortable>
      </ConditionalWrap>
      {children}
    </ConditionalWrap>
  );
};
