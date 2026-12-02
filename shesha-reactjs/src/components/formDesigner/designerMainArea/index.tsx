import { useFormDesigner, useFormDesignerFormMode } from '@/providers/formDesigner';
import { FC } from 'react';
import { useStyles } from '../styles/styles';
import { MainArea } from './mainArea';
import { withToolbox } from './withToolbox';
import { withPropertiesPanel } from './withPropertiesPanel';
import { withValidationPanel } from './withValidationPanel';

const CanvasWithPanels = withToolbox(withPropertiesPanel(withValidationPanel(MainArea)));

export const DesignerMainArea: FC = () => {
  const formMode = useFormDesignerFormMode();
  const { startDragOver } = useFormDesigner();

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
      onDragOverCapture={startDragOver}
    >
      <CanvasWithPanels />
    </div>
  );
};
