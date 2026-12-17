import classNames from 'classnames';
import ConditionalWrap from '@/components/conditionalWrapper';
import { ConfigurableFormComponent } from '../configurableFormComponent';
import { FC, PropsWithChildren, useMemo } from 'react';
import { IComponentsContainerProps } from './componentsContainer';
import { ItemInterface, ReactSortable } from 'react-sortablejs';
import { TOOLBOX_COMPONENT_DROPPABLE_KEY, TOOLBOX_DATA_ITEM_DROPPABLE_KEY } from '@/providers/form/models';
import { ShaForm } from '@/providers/form';
import { useFormDesigner, useFormDesignerIsDragged, useFormDesignerReadOnly } from '@/providers/formDesigner';
import { useStyles } from '../styles/styles';
import { useParent } from '@/providers/parentProvider';
import _ from 'lodash';
import { isToolboxDroppableDataItem } from '../dataSourceTree';
import { isToolboxDroppableComponent } from '../toolboxComponents';
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';
import { ContainerFrame } from './containerFrame';
import { useDesignerSortable } from './useDesignerSortable';
import { DropHint } from './dropHint';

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
  const { updateChildComponents, addComponent, addDataProperty } = formDesigner;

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

  const sortable = useDesignerSortable(containerId, markupContainerId, childIds);

  // the last component of the container is dragged out of it
  const isLastOneDragged = useFormDesignerIsDragged(childIds.length === 1 ? childIds[0] : undefined);

  const renderedComponents = childIds.map((id) => (
    <ConfigurableFormComponent id={id} key={id} />
  ));
  // without components, or while its last one is dragged out, the container is empty and shows its drop hint
  const isEmpty = childIds.length === 0 || (isLastOneDragged && typeof render !== 'function');

  // the frame goes into the container's own wrapper, so the drop list stays its direct child (laid out by its grid or flex)
  const frame = isNullOrWhiteSpace(name) ? null : <ContainerFrame containerId={containerId} name={name} />;

  return (
    <ConditionalWrap
      condition={noDefaultStyling !== true}
      wrap={(content) => (
        <div
          className={classNames(styles.shaComponentsContainer, direction, className)}
          style={frame === null ? wrapperStyle : { position: 'relative', ...wrapperStyle }}
        >
          {frame}
          {content}
        </div>
      )}
    >
      <ConditionalWrap
        // without a wrapper of its own, the container gets one for its frame
        condition={noDefaultStyling === true && frame !== null}
        wrap={(content) => (
          <div style={{ position: 'relative' }}>
            {frame}
            {content}
          </div>
        )}
      >
        <ReactSortable
          // react-sortablejs passes only a change of `disabled` on to the Sortable it has made, it reads the other options
          // (direction, ghostClass) once: a new Sortable is made when the direction changes, e.g. in the container's settings
          key={dropDirection}
          disabled={readOnly}
          {...sortable}
          list={componentsMapped}
          setList={onSetList}
          fallbackOnBody={true}
          swapThreshold={0.5}
          invertSwap={true}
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
          {/* the hint goes last: react-sortablejs pairs children with `list` by index and gives extra children `{}` */}
          {isEmpty && showHintWhenEmpty
            ? [...renderedComponents, <DropHint key="drop-hint" />]
            : typeof render === 'function' ? render(renderedComponents) : renderedComponents}
        </ReactSortable>
      </ConditionalWrap>
      {children}
    </ConditionalWrap>
  );
};
