import { FC } from 'react';
import { Tooltip } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';
import { IModelItem } from '@/interfaces/modelConfigurator';
import { useStyles } from '@/designer-components/_common/styles/listConfiguratorStyles';
import { DataTypes, NumberFormats } from '@/interfaces/dataTypes';
import PropertyWrapper from './propertyWrapper';
import { getIconByDataType } from '@/utils/metadata/helpers';

import { isDefined, isNotEmpty, isNotNullOrWhiteSpace } from '@/utils/nullables';

interface IProps extends IModelItem {
  index: number[];
  parent?: IModelItem | undefined;
}

const getListType = (itemsType: IModelItem | undefined): string => {
  if (isDefined(itemsType)) {
    switch (itemsType.dataType) {
      case DataTypes.string: return 'string';
      case DataTypes.number:
        switch (itemsType.dataFormat) {
          case NumberFormats.int64: return 'integer';
          case NumberFormats.int32: return 'int32';
          case NumberFormats.float: return 'float';
          case NumberFormats.double: return 'double';
          case NumberFormats.decimal: return 'decimal';
          default: return 'undefined';
        }
      case DataTypes.dateTime: return 'date time';
      case DataTypes.date: return 'date';
      case DataTypes.time: return 'time';
      case DataTypes.boolean: return 'boolean';
      case DataTypes.referenceListItem: return isNotNullOrWhiteSpace(itemsType.referenceListId?.name) ? itemsType.referenceListId.name : 'reference list item';
      case DataTypes.geometry: return 'geometry';
    }
  }
  return 'undefined';
};

const ArraySimpleProperty: FC<IProps> = (props) => {
  const { styles } = useStyles();

  const icon = getIconByDataType(props.dataType, props.dataFormat);

  const itemsType = props.properties?.find((p) => p.isItemsType === true);
  const listIcon = isDefined(itemsType) ? getIconByDataType(itemsType.dataType, itemsType.dataFormat) : null;

  const listType = getListType(itemsType);

  return (
    <PropertyWrapper {...props}>
      {icon}<span> </span>{listIcon}
      <span className={styles.shaToolbarItemName}>{props.name} {isNotEmpty(props.label) ? (<>({props.label})</>) : props.label}: <i>List of {`<${listType}>`}</i></span>
      {isNotEmpty(props.description) ? ((
        <Tooltip title={props.description}>
          <QuestionCircleOutlined className={styles.shaHelpIcon} />
        </Tooltip>
      )) : props.description}
    </PropertyWrapper>
  );
};

export default ArraySimpleProperty;
