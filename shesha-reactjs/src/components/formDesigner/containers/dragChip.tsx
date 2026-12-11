import { FC } from 'react';
import { createPortal } from 'react-dom';
import { StopOutlined } from '@ant-design/icons';
import classNames from 'classnames';
import { IToolboxComponentBase } from '@/interfaces';
import { useFormDesignerDraggedType, useFormDesignerDragPointer, useFormDesignerRefusedDrop } from '@/providers/formDesigner';
import { useFormDesignerComponentGetter } from '@/providers/form/hooks';
import { createStyles } from '@/styles';
import { isDefined } from '@/utils/nullables';
import ToolboxComponent from '../toolboxComponent';
import { designerClassNames } from '../styles/styles';

/** Gap between the pointer and the chip, so the chip doesn't cover what is under the pointer. */
const POINTER_OFFSET = 12;

const useStyles = createStyles(({ css, token, iconPrefixCls }) => ({
  dragChip: css`
    position: fixed;
    top: 0;
    left: 0;
    /* above the quick edit dialog */
    z-index: ${token.zIndexPopupBase + 1000};
    pointer-events: none;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    max-width: 280px;
    border: 1px solid ${token.colorBorderSecondary};
    border-radius: 6px;
    background: ${token.colorBgContainer};
    box-shadow: ${token.boxShadowSecondary};

    .${designerClassNames.shaToolboxComponent} {
      display: inline-flex;
      align-items: center;
      margin: 0;
      padding: 4px 10px;
      border: none;
      background: none;
      color: ${token.colorText};
      font-size: 13px;
      font-weight: 500;
      white-space: nowrap;

      .${iconPrefixCls} {
        margin-right: 6px;
      }
    }
  `,
  refused: css`
    border-color: ${token.colorError};
  `,
  warning: css`
    padding: 4px 10px;
    border-top: 1px solid ${token.colorErrorBorder};
    color: ${token.colorError};
    font-size: 12px;

    .${iconPrefixCls} {
      margin-right: 6px;
    }
  `,
}));

interface IDragChipProps {
  component: IToolboxComponentBase;
  /** Where the pointer is in the viewport. */
  x: number;
  y: number;
  /** Why the item can't be dropped where the pointer is. */
  warning?: string | undefined;
}

/** The toolbox item of the dragged component (its icon and name) next to the pointer, with a warning when it can't be dropped there. */
export const DragChip: FC<IDragChipProps> = ({ component, x, y, warning }) => {
  const { styles } = useStyles();

  return createPortal(
    <div
      className={classNames(styles.dragChip, { [styles.refused]: isDefined(warning) })}
      style={{ transform: `translate(${x + POINTER_OFFSET}px, ${y + POINTER_OFFSET}px)` }}
    >
      <ToolboxComponent component={component} index={0} showTooltip={false} />
      {isDefined(warning) && <div className={styles.warning}><StopOutlined />{warning}</div>}
    </div>,
    document.body,
  );
};

/**
 * The drag chip of the component being dragged in the designer. The browser takes its drag image once, when the drag
 * starts, so the chip is drawn instead (see `hideDragImage`), and can tell when the container under the pointer refuses it.
 */
export const DragChipOverlay: FC = () => {
  const pointer = useFormDesignerDragPointer();
  const refusedDrop = useFormDesignerRefusedDrop();
  const draggedType = useFormDesignerDraggedType();
  const getToolboxComponent = useFormDesignerComponentGetter();
  const component = isDefined(draggedType) ? getToolboxComponent(draggedType) : undefined;

  return isDefined(pointer) && isDefined(component)
    ? <DragChip component={component} x={pointer.x} y={pointer.y} warning={refusedDrop?.message} />
    : null;
};

// made up front: the browser only uses a picture that has loaded by the time the drag starts
const EMPTY_DRAG_IMAGE = typeof Image === 'undefined'
  ? undefined
  : Object.assign(new Image(), { src: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' });

/** SortableJS `setData`: hides the browser's drag image, as DragChipOverlay shows the dragged component instead. */
export const hideDragImage = (dataTransfer: DataTransfer): void => {
  // some browsers (Firefox) only start a drag that has data
  dataTransfer.setData('Text', '');
  if (isDefined(EMPTY_DRAG_IMAGE)) dataTransfer.setDragImage(EMPTY_DRAG_IMAGE, 0, 0);
};
