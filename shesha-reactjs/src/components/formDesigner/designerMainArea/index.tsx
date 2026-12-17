import { useFormDesigner, useFormDesignerFormMode } from '@/providers/formDesigner';
import { DragEvent, FC } from 'react';
import { DragChipOverlay } from '../containers/dragChip';
import { useStyles } from '../styles/styles';
import { MainArea } from './mainArea';
import { withToolbox } from './withToolbox';
import { withPropertiesPanel } from './withPropertiesPanel';
import { withValidationPanel } from './withValidationPanel';

const CanvasWithPanels = withToolbox(withPropertiesPanel(withValidationPanel(MainArea)));

export const DesignerMainArea: FC = () => {
  const formMode = useFormDesignerFormMode();
  const { startDragOver, leaveDesigner } = useFormDesigner();

  const onDragOverCapture = (e: DragEvent): void => {
    startDragOver({ x: e.clientX, y: e.clientY });
  };

  // the pointer leaves for somewhere else, rather than for another element inside
  const onDragLeave = (e: DragEvent): void => {
    if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) leaveDesigner();
  };

  const { styles } = useStyles();

  return (
    <div
      className={styles.mainArea}
      style={{
        borderTop: '1px solid #d3d3d3',
        ...(formMode !== 'designer' && {
          maxHeight: '85vh',
          overflow: 'auto',
        }),
      }}
      // on the way down, before SortableJS handles the dragover in the containers
      onDragOverCapture={onDragOverCapture}
      onDragLeave={onDragLeave}
    >
      <CanvasWithPanels />
      <DragChipOverlay />
    </div>
  );
};
