import { QuestionCircleOutlined } from '@ant-design/icons';
import { Tooltip } from 'antd';
import { FC } from 'react';
import { IconType, ShaIcon } from '@/components/shaIcon';
import {
  ColumnsItemProps,
  IConfigurableActionColumnsProps,
} from '@/providers/datatableColumnsConfigurator/models';
import { useStyles } from '@/components/listEditor/styles/styles';

import { isDefined, isNotEmpty } from '@/utils/nullables';

export interface IProps {
  item: ColumnsItemProps;
}

export const Column: FC<IProps> = ({ item }) => {
  const { styles } = useStyles();

  const actionProps = item.columnType === 'action' ? (item as IConfigurableActionColumnsProps) : null;

  return (
    <>
      {isDefined(actionProps) && isNotEmpty(actionProps.icon) && (<ShaIcon iconName={actionProps.icon as IconType} />)}
      <span className={styles.listItemName}>{item.caption}</span>
      {isNotEmpty(item.description) ? (item.columnType === "data" && ((
        <Tooltip title={item.description}>
          <QuestionCircleOutlined className={styles.helpIcon} />
        </Tooltip>
      ))) : item.description}
    </>
  );
};
