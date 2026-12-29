import { FC } from 'react';
import { Tooltip } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';
import { IModelItem } from '@/interfaces/modelConfigurator';
import { getIconByDataType } from '@/utils/metadata';
import { useStyles } from '@/designer-components/_common/styles/listConfiguratorStyles';
import PropertyWrapper from './propertyWrapper';
import { getEntityTypeName } from '@/providers/metadataDispatcher/entities/utils';
import { isDefined, isNotNullOrWhiteSpace } from '@/utils/nullables';

interface IProps extends IModelItem {
  index: number[];
  parent?: IModelItem | undefined;
}

const ArrayEntityProperty: FC<IProps> = (props) => {
  const { styles } = useStyles();

  const icon = getIconByDataType(props.dataType, props.dataFormat);

  const itemsType = props.properties?.find((p) => p.isItemsType === true);
  const listType = getEntityTypeName(itemsType?.entityType);
  const listIcon = isDefined(itemsType) ? getIconByDataType(itemsType.dataType, itemsType.dataFormat) : null;

  return (
    <PropertyWrapper {...props}>
      {icon}<span> </span>{listIcon}
      <span className={styles.shaToolbarItemName}>{props.name} {isNotNullOrWhiteSpace(props.label) && <>({props.label})</>}: <i>List of {`<${listType ?? 'undefined'}>`}</i></span>
      {isNotNullOrWhiteSpace(props.description) && (
        <Tooltip title={props.description}>
          <QuestionCircleOutlined className={styles.shaHelpIcon} />
        </Tooltip>
      )}
    </PropertyWrapper>
  );
};

export default ArrayEntityProperty;
