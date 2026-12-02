import { useFormDesignerOverContainerId, useFormDesignerRefusedDrop } from "@/providers/formDesigner";
import { IConfigurableFormComponent } from "@/providers/form/models";
import { createStyles } from "@/styles";
import { StopOutlined } from "@ant-design/icons";
import classNames from "classnames";
import { FC, PropsWithChildren } from "react";
import Sortable from "sortablejs";

export const getComponentDisplayName = (component: IConfigurableFormComponent): string =>
  component.componentName ?? component.propertyName ?? component.type;

/** Name shown on the frame of a container that belongs to `owner`, e.g. `tabs1 > Details` for a tab. */
export const getContainerName = (owner: IConfigurableFormComponent, part: string): string =>
  `${getComponentDisplayName(owner)} > ${part}`;

/**
 * Attribute with the id of the drop container, on the parent element of its drop list: the root element of the component
 * when the container is the component itself (set by KnownFormComponent), otherwise the ContainerFrameHost around it.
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
  host: css`
    position: relative;
  `,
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

  // a container that refused the dragged component tells why instead of its name
  if (refusedDrop?.containerId === containerId)
    return (
      <div className={classNames(styles.frame, styles.refused)}>
        <div className={styles.label}><StopOutlined /> {refusedDrop.message}</div>
      </div>
    );

  return containerId === overContainerId
    ? (
      <div className={styles.frame}>
        <div className={styles.label}>{name}</div>
      </div>
    )
    : null;
};

/** Wraps the drop list of a container that is only part of its component (a tab, a column), so it gets its own frame. */
export const ContainerFrameHost: FC<PropsWithChildren<ContainerFrameProps>> = ({ containerId, name, children }) => {
  const { styles } = useStyles();

  return (
    <div className={styles.host} {...{ [DROP_CONTAINER_ID_ATTR]: containerId }}>
      <ContainerFrame containerId={containerId} name={name} />
      {children}
    </div>
  );
};
