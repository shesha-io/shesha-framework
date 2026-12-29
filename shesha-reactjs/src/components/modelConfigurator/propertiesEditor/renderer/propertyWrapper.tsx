import { FC, PropsWithChildren } from 'react';
import { Button, Tag, Tooltip } from 'antd';
import { DeleteFilled, EyeInvisibleOutlined, InfoCircleOutlined, WarningFilled } from '@ant-design/icons';
import { usePropertiesEditor } from '../provider';
import DragHandle from './dragHandle';
import classNames from 'classnames';
import { IModelItem } from '@/interfaces/modelConfigurator';
import { MetadataSourceType } from '@/interfaces/metadata';
import { useStyles } from '@/designer-components/_common/styles/listConfiguratorStyles';
import { ArrayFormats, DataTypes } from '@/interfaces/dataTypes';
import { EntityInitFlags } from '@/apis/modelConfigurations';
import { useModelConfigurator } from '@/providers/modelConfigurator';

import { isDefined, isNotNullOrWhiteSpace } from '@/utils/nullables';

interface IProps extends IModelItem {
  index: number[];
  parent?: IModelItem | undefined;
}

const PropertyWrapper: FC<PropsWithChildren<IProps>> = (props) => {
  const { deleteItem, selectedItemId, selectedItemRef } = usePropertiesEditor();
  const { errors } = useModelConfigurator();
  const { styles } = useStyles();

  const onDeleteClick = (): void => {
    deleteItem(props.id);
  };

  const hasInputError = (errors ?? [])
    .filter((x) => typeof x !== 'string' && x.propertyName === props.name)
    .map((x) => typeof x === 'string' ? x : x.errors)
    .join('; ');

  // isDefined(props.initStatus) &&
  const needRestart =
    props.source !== 1 &&
    Boolean((props.initStatus ?? 0) & (EntityInitFlags.DbActionRequired | EntityInitFlags.InitializationRequired)) && // eslint-disable-line no-bitwise
    !isNotNullOrWhiteSpace(props.inheritedFromId) &&
    !isDefined(props.parent);

  const hasError =
    props.source !== 1 &&
    Boolean((props.initStatus ?? 0) & (EntityInitFlags.DbActionFailed | EntityInitFlags.InitializationFailed)) && // eslint-disable-line no-bitwise
    !isNotNullOrWhiteSpace(props.inheritedFromId) &&
    !isDefined(props.parent) &&
    !(props.dataType === DataTypes.array && props.dataFormat === ArrayFormats.entityReference);

  return (
    <div
      className={classNames(styles.shaToolbarItem, { selected: selectedItemId === props.id })}
      ref={selectedItemId === props.id ? selectedItemRef : undefined}
      style={{ color: props.suppress === true ? 'silver' : isNotNullOrWhiteSpace(props.inheritedFromId) ? 'green' : undefined }}
    >
      <div className={styles.shaToolbarItemHeader}>
        <DragHandle id={props.id} />
        {props.suppress === true ? (!(props.isItemsType === true) && (<span><EyeInvisibleOutlined /> </span>)) : props.suppress}
        {needRestart && !hasError && (
          <Tooltip title="This property has changes which require an application restart before they can take effect">
            <span style={{ color: 'red' }}><InfoCircleOutlined /> </span>
          </Tooltip>
        )}
        {hasError && (
          <Tooltip title={`This property has initialization errors which require a fix and an application restart: ${props.initMessage ?? 'undefined'}`}>
            <span style={{ color: 'red' }}><WarningFilled /> </span>
          </Tooltip>
        )}
        {hasInputError && (
          <Tooltip title={`This property has configuration errors: ${hasInputError}`}>
            <span style={{ color: 'red' }}><WarningFilled /> </span>
          </Tooltip>
        )}
        {props.children}
        <div className={styles.shaToolbarItemControls}>
          {
            isNotNullOrWhiteSpace(props.inheritedFromId)
              ? <Tag>Inherited</Tag>
              : props.source === MetadataSourceType.ApplicationCode
                ? <Tag>APP</Tag>
                : <Button icon={<DeleteFilled color="red" />} onClick={onDeleteClick} size="small" danger />
          }
        </div>
      </div>
    </div>
  );
};

export default PropertyWrapper;
