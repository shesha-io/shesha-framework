import { FC } from 'react';
import { Tooltip } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';
import { IModelItem } from '@/interfaces/modelConfigurator';
import { getIconByDataType } from '@/utils/metadata';
import { useStyles } from '@/designer-components/_common/styles/listConfiguratorStyles';
import { DataTypes, EntityFormats, ObjectFormats } from '@/interfaces/dataTypes';
import PropertyWrapper from './propertyWrapper';
import { getEntityTypeName } from '@/providers/metadataDispatcher/entities/utils';

import { isDefined, isNotEmpty } from '@/utils/nullables';

export interface IProps extends IModelItem {
  index: number[];
  parent?: IModelItem | undefined;
}

export const SimpleProperty: FC<IProps> = (props) => {
  const { styles } = useStyles();

  const entityType = getEntityTypeName(props.entityType);
  const icon = getIconByDataType(props.dataType, props.dataFormat === EntityFormats.entity ? entityType : props.dataFormat);

  const label = props.isItemsType === true
    ? <>Array items type</>
    : <>{props.name} {isNotEmpty(props.label) ? (<>({props.label})</>) : props.label}</>;

  const labelInfo = props.dataType === DataTypes.entityReference
    ? <>: <i>{entityType ?? (props.dataFormat === EntityFormats.genericEntity ? 'Generic entity reference' : 'undefined')}</i></>
    : props.dataType === DataTypes.object && props.dataFormat === ObjectFormats.interface
      ? <>: <i>{entityType ?? 'undefined'}</i></>
      : null;


  const refList = props.dataType === DataTypes.referenceListItem && isDefined(props.referenceListId)
    ? <span> <i>{`RefList<${props.referenceListId.name}>`}</i></span>
    : null;

  return (
    <PropertyWrapper {...props}>
      {icon}
      <span className={styles.shaToolbarItemName}>{label}{labelInfo}{refList}</span>
      {isNotEmpty(props.description) ? ((
        <Tooltip title={props.description}>
          <QuestionCircleOutlined className={styles.shaHelpIcon} />
        </Tooltip>
      )) : props.description}
    </PropertyWrapper>
  );
};


