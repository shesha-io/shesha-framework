import { useFormDesignerOverContainerId, useFormDesignerRefusedDrop } from "@/providers/formDesigner";
import { IConfigurableFormComponent } from "@/providers/form/models";
import { createStyles } from "@/styles";
import classNames from "classnames";
import { FC } from "react";
import Sortable from "sortablejs";

export const getComponentDisplayName = (component: IConfigurableFormComponent): string =>
  component.componentName ?? component.propertyName ?? component.type;

/** Name shown on the frame of a container that belongs to `owner`, e.g. `tabs1 > Details` for a tab. */
export const getContainerName = (owner: IConfigurableFormComponent, part: string): string =>
  `${getComponentDisplayName(owner)} > ${part}`;

/**
 * Attribute with the id of the drop container, on the parent element of its drop list: the root element of the component
 * when the container is the component itself (set by KnownFormComponent), otherwise the wrapper ComponentsContainerDesigner puts around it.
 */
const DROP_CONTAINER_ID_ATTR = 'data-sha-c-id';

/** Id of the drop container SortableJS is moving the dragged item into. */
export const getDropContainerId = (evt: Sortable.MoveEvent): string =>
  evt.to.parentElement?.getAttribute(DROP_CONTAINER_ID_ATTR) ?? '';

interface ContainerFrameProps {
  containerId: string;
  name: string;
}

const useStyles = createStyles(({ css, token }) => ({
  frame: css`
    position: absolute;
    inset: 0;
    z-index: 10000;
    pointer-events: none;
    border: 2px dashed ${token.colorPrimary};
    border-radius: 3px;
    font-size: 12px;
    white-space: nowrap;
  `,
  label: css`
    position: absolute;
    pointer-events: none;
    color: ${token.colorPrimary};
    background-color: ${token.colorBgContainer};
    padding: 0px 5px;
    border-radius: 3px;
  `,
  refused: css`
    border-color: ${token.colorError};

    > * {
      color: ${token.colorError};
    }
  `,
}));

export const ContainerFrame: FC<ContainerFrameProps> = ({ containerId, name }) => {
  const { styles } = useStyles();
  const overContainerId = useFormDesignerOverContainerId();
  const refusedDrop = useFormDesignerRefusedDrop();

  // a container that refused the dragged component is framed in red; the drag chip tells why
  const isRefused = refusedDrop?.containerId === containerId;

  return isRefused || containerId === overContainerId
    ? (
      <div className={classNames(styles.frame, { [styles.refused]: isRefused })}>
        <div className={styles.label}>{name}</div>
      </div>
    )
    : null;
};
