import { EyeInvisibleOutlined, SettingOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import { FC } from 'react';
import DragHandle from './dragHandle';
import { useStyles } from './styles/styles';
import classNames from 'classnames';
import { IRefListItemFormModel } from '../provider/models';
import { useRefListItemGroupConfigurator } from '../provider';
import { ShaIcon, IconType } from '@/components/shaIcon';

import { isDefined, isNotEmpty } from '@/utils/nullables';

interface IRefListGroupItemProps extends IRefListItemFormModel {
  index: number[];
  onConfigClick?: ((selectedItemId: string) => void) | undefined;
}

const RefListItem: FC<IRefListGroupItemProps> = (props) => {
  const { styles } = useStyles();
  const { selectedItemId } = useRefListItemGroupConfigurator();

  const onEditBtnClick = (): void => {
    if (isDefined(props.onConfigClick)) {
      props.onConfigClick(props.id);
    }
  };
  return (
    <div className={classNames(styles.shaToolbarItem, { selected: selectedItemId === props.id })}>
      <div className={classNames(styles.shaToolbarItemHeader)}>
        <DragHandle id={props.id} />
        <span className={styles.shaToolbarItemName}>
          {isNotEmpty(props.icon) ? (<ShaIcon iconName={props.icon as IconType} />) : props.icon}
          {props.item}
        </span>
        {props.hidden === true ? ((
          <EyeInvisibleOutlined style={{ marginRight: '8px', color: '#999' }} />
        )) : props.hidden}
        <div className={styles.shaToolbarItemControls}>

          <Button icon={<SettingOutlined />} onClick={onEditBtnClick} size="small" />
        </div>
      </div>
    </div>
  );
};

export default RefListItem;
