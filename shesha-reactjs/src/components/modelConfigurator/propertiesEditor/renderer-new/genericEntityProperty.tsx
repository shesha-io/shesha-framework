import { FC } from 'react';
import { Tag, Tooltip } from 'antd';
import { QuestionCircleOutlined, EyeInvisibleOutlined } from '@ant-design/icons';
import { IModelItem } from '@/interfaces/modelConfigurator';
import GenericOutlined from '@/icons/genericOutlined';
import { useStyles } from '@/designer-components/_common/styles/listConfiguratorStyles';

import { isNotEmpty } from '@/utils/nullables';

export interface IProps extends IModelItem {
  index: number[];
}

export const GenericEntityProperty: FC<IProps> = (props) => {
  const { styles } = useStyles();

  return (
    <div>
      {props.suppress === true ? (<span><EyeInvisibleOutlined /> </span>) : props.suppress}
      <GenericOutlined />
      <span className={styles.shaToolbarItemName}>{props.name} {isNotEmpty(props.label) ? (<>({props.label})</>) : props.label}: <i>Generic entity reference</i></span>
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
