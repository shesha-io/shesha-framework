import { DeleteFilled, SettingOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import { FC } from 'react';
import DragHandle from './dragHandle';
import { useStyles } from './styles/styles';
import classNames from 'classnames';
import { useLayerGroupConfigurator } from '@/providers/layersProvider';
import { ILayerFormModel } from '@/providers/layersProvider/models';
import { ShaIcon, IconType } from '../shaIcon';

import { isDefined, isNotEmpty, undefinedIfEmpty } from '@/utils/nullables';

interface ILayerGroupItemProps extends ILayerFormModel {
  index: number[];
  onConfigClick?: ((selectedItemId: string) => void) | undefined;
}

const LayerItem: FC<ILayerGroupItemProps> = (props) => {
  const { styles } = useStyles();
  const { deleteLayer, selectedItemId, readOnly } = useLayerGroupConfigurator();

  const onDeleteClick = (): void => {
    deleteLayer(props.id);
  };

  const onEditBtnClick = (): void => {
    if (isDefined(props.onConfigClick)) {
      props.onConfigClick(props.id);
    }
  };

  return (
    <div className={classNames(styles.shaToolbarItem, { selected: selectedItemId === props.id })}>
      <div className={classNames(styles.shaToolbarItemHeader)} style={{ display: 'flex' }}>
        <DragHandle id={props.id} />
        <span className={styles.shaToolbarItemName}>
          {isNotEmpty(props.icon) ? (<ShaIcon iconName={props.icon as IconType} />) : props.icon}
          {undefinedIfEmpty(props.label) ?? (props.name)}
        </span>
        <div className={styles.shaToolbarItemControls}>
          <Button icon={<SettingOutlined />} onClick={onEditBtnClick} size="small" />

          {!readOnly && <Button icon={<DeleteFilled color="red" />} onClick={onDeleteClick} size="small" danger />}
        </div>
      </div>
    </div>
  );
};

export default LayerItem;
