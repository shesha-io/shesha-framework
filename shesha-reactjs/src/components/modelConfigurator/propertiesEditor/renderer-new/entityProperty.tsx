import { FC } from 'react';
import { Tag, Tooltip } from 'antd';
import { QuestionCircleOutlined, EyeInvisibleOutlined } from '@ant-design/icons';
import { IModelItem } from '@/interfaces/modelConfigurator';
import { getIconTypeByDataType } from '@/utils/metadata';
import { ShaIcon } from '@/components/shaIcon';
import { useStyles } from '@/designer-components/_common/styles/listConfiguratorStyles';
import { getEntityTypeName } from '@/providers/metadataDispatcher/entities/utils';

import { isNotEmpty } from '@/utils/nullables';

export interface IProps extends IModelItem {
  index: number[];
}

export const EntityProperty: FC<IProps> = (props) => {
  const { styles } = useStyles();

  const icon = getIconTypeByDataType(props.dataType);

  return (
    <div>
      {props.suppress === true ? (<span><EyeInvisibleOutlined /> </span>) : props.suppress}
      {isNotEmpty(icon) ? (<ShaIcon iconName={icon} />) : icon}
      <span className={styles.shaToolbarItemName}>{props.name} {isNotEmpty(props.label) ? (<>({props.label})</>) : props.label}: <i>{getEntityTypeName(props.entityType) ?? 'undefined'}</i></span>
      {isNotEmpty(props.description) ? ((
        <Tooltip title={props.description}>
          <QuestionCircleOutlined className={styles.shaHelpIcon} />
        </Tooltip>
      )) : props.description}
      <div className={styles.shaToolbarItemControls}>
        <Tag>App</Tag>
      </div>
    </div>
  );
};
