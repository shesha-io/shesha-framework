import classNames from 'classnames';
import ConditionalWrap from '@/components/conditionalWrapper';
import { FC, useMemo } from 'react';
import { ItemInterface, ReactSortable } from 'react-sortablejs';
import { TOOLBOX_COMPONENT_DROPPABLE_KEY } from '@/providers/form/models';
import { ShaForm } from '@/providers/form';
import { useFormDesigner, useFormDesignerReadOnly } from '@/providers/formDesigner';
import { useStyles } from '../../../components/formDesigner/styles/styles';
import { useParent } from '@/providers/parentProvider';
import _ from 'lodash';
import { getAlignmentStyle } from '@/components/formDesigner/containers/util';
import { ISettingContainerProps } from './settingComponentContainer';
import { isDefined } from '@/utils/nullables';
import DesignerFormComponent from '@/components/formDesigner/formComponent/designerFormComponent';

export const SettingContainerDesigner: FC<ISettingContainerProps> = (props) => {
  const {
    containerId,
    direction = 'vertical',
    className,
    wrapperStyle,
    style: incomingStyle,
    noDefaultStyling,
    component,
  } = props;

  const { styles } = useStyles();
  const parent = useParent();

  const readOnly = useFormDesignerReadOnly();
  const formDesigner = useFormDesigner();
  const { addComponent, startDragging, endDragging } = formDesigner;

  // the id the container has in the form markup, without the prefix of a subform
  const markupContainerId = containerId.replace(`${parent.subFormIdPrefix}.`, '');
  const childIds = ShaForm.useChildComponentIds(markupContainerId);

  const onSetList = (newState: ItemInterface[]): void => {
    if (!formDesigner.hasDragged) return;

    if (newState.length === 2) {
      return;
    }
    const newComponentIndex = newState.findIndex((item) => item['type'] === TOOLBOX_COMPONENT_DROPPABLE_KEY);
    if (newComponentIndex > -1) {
      // add new component
      const toolboxComponent = newState[newComponentIndex];
      if (!isDefined(toolboxComponent))
        throw new Error("toolboxComponent is undefined, cannot add component");

      addComponent({
        containerId,
        componentType: toolboxComponent.id.toString(),
        index: newComponentIndex,
      });
    }
  };

  const componentsMapped = useMemo<ItemInterface[]>(() => {
    return childIds.map<ItemInterface>((id) => ({
      id: id,
    }));
  }, [childIds]);

  const onDragStart = (): void => {
    startDragging(containerId);
  };

  const onDragEnd = (): void => {
    endDragging();
  };

  const style = getAlignmentStyle(props);

  return (
    <ConditionalWrap
      condition={noDefaultStyling !== true}
      wrap={(content) => (
        <div className={classNames(styles.shaComponentsContainer, direction, className)} style={wrapperStyle}>
          {content}
        </div>
      )}
    >
      <>
        <ReactSortable
          disabled={readOnly}
          onStart={onDragStart}
          onEnd={onDragEnd}
          list={componentsMapped}
          setList={onSetList}
          fallbackOnBody={true}
          swapThreshold={0.5}
          group={{
            name: 'shared',
            // refuses a component that would miss its required parent here, see ComponentsContainerDesigner
            put: () => formDesigner.askToDropInto(containerId, markupContainerId),
          }}
          sort={true}
          draggable={`.${styles.shaComponent}`}
          animation={75}
          ghostClass={styles.shaComponentGhost}
          emptyInsertThreshold={20}
          handle={`.${styles.componentDragHandle}`}
          scroll={true}
          bubbleScroll={true}
          direction={direction}
          className={noDefaultStyling === true ? '' : styles.shaComponentsContainerInner}
          style={{ ...style, ...incomingStyle }}
        >
          {childIds.length === 0 && <div className={styles.shaDropHint}>Drag and Drop form component</div>}
          {component.id && <DesignerFormComponent componentModel={component} />}
        </ReactSortable>
      </>
    </ConditionalWrap>
  );
};
