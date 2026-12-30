import { FC, useContext, useState } from 'react';
import { CollapsiblePanel, ICollapsiblePanelProps } from '@/components/panel';
import { useSettingsForm } from './settingsForm';
import { createNamedContext } from '@/utils/react';
import { isNotNullOrWhiteSpace } from '@/utils/nullables';

type ISettingsCollapsiblePanelProps = ICollapsiblePanelProps;

export interface ISettingsCollapsiblePanelActionsContext {
  registerField: (name: string) => void;
}

const SettingsCollapsiblePanelActionsContext = createNamedContext<ISettingsCollapsiblePanelActionsContext | undefined>(undefined, "SettingsCollapsiblePanelActionsContext");

const SettingsCollapsiblePanel: FC<ISettingsCollapsiblePanelProps> = (props) => {
  const [fields, setFields] = useState<string[]>([]);
  const { propertyFilter } = useSettingsForm();

  const registerField = (name: string): void => {
    if (!isNotNullOrWhiteSpace(fields.find((x) => (x === name))))
      setFields((prev) => ([...prev, name]));
  };

  const settingsCollapsiblePanelActions: ISettingsCollapsiblePanelActionsContext = { registerField };

  const show = fields.length === 0 || typeof propertyFilter !== 'function' ||
    isNotNullOrWhiteSpace(fields.find((x) => (propertyFilter(x))));

  return (
    <SettingsCollapsiblePanelActionsContext.Provider value={settingsCollapsiblePanelActions}>
      {show
        ? <CollapsiblePanel expandIconPosition="start" {...props} border={{ radius: { all: '8px' }, radiusType: 'all' }} headerStyles={{ border: { radius: { all: '8px' }, radiusType: 'all' } }} />
        : null}
    </SettingsCollapsiblePanelActionsContext.Provider>
  );
};

export function useSettingsPanel(required: boolean): ISettingsCollapsiblePanelActionsContext | undefined {
  const actionsContext = useContext(SettingsCollapsiblePanelActionsContext);
  if (actionsContext === undefined && required)
    throw new Error('useSettingsPanel must be used within a SettingsCollapsiblePanel');

  return actionsContext;
}

export default SettingsCollapsiblePanel;
