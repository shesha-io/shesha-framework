import { FC } from 'react';
import { Button, Tooltip } from 'antd';
import { QuestionCircleOutlined, PlusOutlined, DatabaseOutlined } from '@ant-design/icons';
import { usePropertiesEditor } from '../provider';
import { IModelItem } from '@/interfaces/modelConfigurator';
import { useStyles } from '@/designer-components/_common/styles/listConfiguratorStyles';
import { ItemChangeDetails } from '@/components/listEditor';
import { JsonOutlined } from '@/icons/jsonOutlined';
import PropertyWrapper from './propertyWrapper';
import { ContainerRenderer } from './itemsContainer';
import { MetadataSourceType } from '@/interfaces/metadata';
import { isNonEmptyArray } from '@/utils/array';

import { isDefined, isNotEmpty, isNotNullOrWhiteSpace } from '@/utils/nullables';

interface IProps {
  index: number[];
  data: IModelItem;
  parent?: IModelItem | undefined;
  containerRendering: ContainerRenderer;
  onChange?: ((newValue: IModelItem, changeDetails?: ItemChangeDetails) => void) | undefined;
}

const ArrayObjectProperty: FC<IProps> = (props) => {
  const { addItem } = usePropertiesEditor();
  const { styles } = useStyles();

  const onAddChildClick = (): void => {
    if (isNonEmptyArray(props.data.properties))
      addItem(props.data.properties[0].id).catch((error) => {
        console.error('Failed to add child', error);
        throw error;
      });
  };

  const itemsType = props.data.properties?.find((p) => p.isItemsType === true);

  return (
    <PropertyWrapper {...props.data} index={props.index}>
      <DatabaseOutlined /><span> </span><JsonOutlined />
      <span className={styles.shaToolbarItemName}>{props.data.name} {isNotEmpty(props.data.label) ? (<>({props.data.label})</>) : props.data.label}: <i>{'List of <object>'}</i></span>
      {isNotEmpty(props.data.description) ? ((
        <Tooltip title={props.data.description}>
          <QuestionCircleOutlined className={styles.shaHelpIcon} />
        </Tooltip>
      )) : props.data.description}
      {
        props.data.source === MetadataSourceType.UserDefined && !isNotNullOrWhiteSpace(props.data.inheritedFromId) &&
        <Button icon={<PlusOutlined color="red" />} onClick={onAddChildClick} size="small">Add child</Button>
      }
      <div className={styles.shaToolbarGroupContainer}>
        {props.containerRendering({
          index: props.index,
          items: itemsType?.properties ?? ([]),
          parent: props.data,
          disableDrag: true,
          onChange: (newItems, changeDetails) => {
            if (isDefined(props.onChange))
              props.onChange({ ...props.data, properties: [...newItems] }, changeDetails);
          },
        })}
      </div>
    </PropertyWrapper>
  );
};

export default ArrayObjectProperty;
