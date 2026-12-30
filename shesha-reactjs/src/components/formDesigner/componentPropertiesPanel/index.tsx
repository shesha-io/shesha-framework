import { memo, FC, useCallback } from 'react';
import { Empty } from 'antd';
import { useFormDesigner, useFormDesignerReadOnly, useFormDesignerSelectedComponentId } from '@/providers/formDesigner';
import { useStyles } from './styles';

import { isNotNullOrWhiteSpace } from '@/utils/nullables';

const ComponentPropertiesPanelInner: FC = () => {
  const { styles } = useStyles();
  const formDesigner = useFormDesigner();
  const readOnly = useFormDesignerReadOnly();
  const selectedComponentId = useFormDesignerSelectedComponentId();

  const panelRef = useCallback((node: HTMLDivElement | null) => {
    formDesigner.setSettingsPanelElement(node);
  }, [formDesigner]);

  return (
    <>
      {!isNotNullOrWhiteSpace(selectedComponentId) && (
        <div className={styles.emptyState}>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={readOnly ? 'Please select a component to view settings' : 'Please select a component to begin editing'}
          />
        </div>
      )}
      <div ref={panelRef}></div>
    </>
  );
};

export const ComponentPropertiesPanel = memo(ComponentPropertiesPanelInner);

