import { useFormDesignerOverContainerId } from "@/providers/formDesigner";
import { FC } from "react";

interface ContainerFrameProps {
  containerId: string;
  name: string;
}

export const ContainerFrame: FC<ContainerFrameProps> = ({ containerId, name }) => {
  const overContainerId = useFormDesignerOverContainerId();

  const isDragOver = containerId === overContainerId;

  return isDragOver
    ? (
      <div style={{
        position: 'absolute',
        left: 0, top: 0, bottom: 0, right: 0,
        zIndex: 10000,
        pointerEvents: 'none',
        display: 'flex',
        alignItems: 'center',
        borderRadius: '3px',
        fontSize: '12px',
        whiteSpace: 'nowrap',
        background: 'transparent',
        borderColor: 'green',
        borderStyle: 'dashed',
        borderWidth: '2px',
      }}
      >
        <span style={{ position: 'absolute', left: 5, top: 5, pointerEvents: 'none', color: 'green' }}>{name}</span>
      </div>
    )
    : null;
};
