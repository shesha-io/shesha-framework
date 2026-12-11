import { useFormDesignerContainerDropState } from "@/providers/formDesigner";
import { createStyles } from "@/styles";
import classNames from "classnames";
import { FC } from "react";
import { isDefined } from "@/utils/nullables";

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
  // re-renders only when the frame of this container changes
  const dropState = useFormDesignerContainerDropState(containerId);

  // a container that refused the dragged component is framed in red; the drag chip tells why
  return isDefined(dropState)
    ? (
      <div className={classNames(styles.frame, { [styles.refused]: dropState === 'refused' })}>
        <div className={styles.label}>{name}</div>
      </div>
    )
    : null;
};
