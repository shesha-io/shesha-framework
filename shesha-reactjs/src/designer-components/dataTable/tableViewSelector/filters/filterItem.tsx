import { QuestionCircleOutlined, SettingOutlined } from '@ant-design/icons';
import { Button, Space, Tooltip } from 'antd';
import { FC, useState } from 'react';
import { FilterItemSettingsModal } from './filterItemSettingsModal';
import { useStyles } from '@/components/listEditor/styles/styles';
import { useStyles as useItemStyles } from './styles';
import { ItemChangeDetails } from '@/components/listEditor';
import { IStoredFilter } from '@/interfaces';

import { isNotEmpty } from '@/utils/nullables';

export interface IFilterItemProps {
  value: IStoredFilter;
  onChange: (newValue: IStoredFilter, changeDetails?: ItemChangeDetails) => void;
  readOnly: boolean;
}

export const FilterItem: FC<IFilterItemProps> = ({ value, onChange, readOnly }) => {
  const { styles } = useStyles();
  const { styles: itemStyles } = useItemStyles();

  const { name, tooltip } = value;
  const [settingsVisible, setSettingsVisible] = useState<boolean>(false);

  const onEditBtnClick = (): void => {
    setSettingsVisible(true);
  };

  const onSaveSettings = (newValue: IStoredFilter): void => {
    onChange(newValue);
    setSettingsVisible(false);
  };

  const onCancelSettings = (): void => {
    setSettingsVisible(false);
  };

  return (
    <>
      <div className={itemStyles.filterItem}>
        <Space>
          {name}

          {isNotEmpty(tooltip) ? ((
            <Tooltip title={tooltip} className={styles.helpIcon}>
              <QuestionCircleOutlined />
            </Tooltip>
          )) : tooltip}
        </Space>
        <div className={itemStyles.controls}>
          <Button type="link" icon={<SettingOutlined />} onClick={onEditBtnClick} size="small" />
        </div>
      </div>
      {settingsVisible && <FilterItemSettingsModal value={value} onSave={onSaveSettings} onCancel={onCancelSettings} readOnly={readOnly} />}
    </>
  );
};
