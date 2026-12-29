import { FC } from 'react';
import { Tag, Tooltip } from 'antd';
import { QuestionCircleOutlined, EyeInvisibleOutlined } from '@ant-design/icons';
import { IModelItem } from '@/interfaces/modelConfigurator';
import { JsonOutlined } from '@/icons/jsonOutlined';
import { useStyles } from '@/designer-components/_common/styles/listConfiguratorStyles';
import { getEntityTypeName } from '@/providers/metadataDispatcher/entities/utils';

import { isNotEmpty } from '@/utils/nullables';

export interface IProps extends IModelItem {
  index: number[];
}

export const JsonProperty: FC<IProps> = (props) => {
  const { styles } = useStyles();

  return (
    <div>
      {props.suppress === true ? (<span><EyeInvisibleOutlined /> </span>) : props.suppress}
      <JsonOutlined />
      <span className={styles.shaToolbarItemName}>{props.name} : <i>{getEntityTypeName(props.entityType) ?? 'undefined'}</i></span>
      {isNotEmpty(props.description) ? ((
        <Tooltip title={props.description}>
          <QuestionCircleOutlined className={styles.shaHelpIcon} />
        </Tooltip>
      )) : props.description}
      <div className={styles.shaToolbarItemControls}>
        <Tag>Json</Tag>
      </div>

    </div>
  );
};
