import { FC, useState } from 'react';
import classNames from 'classnames';
import { RightOutlined } from '@ant-design/icons';
import { Tooltip } from 'antd';
import { useStyles } from './styles/styles';
import { ISidebarProps, SidebarPanelPosition } from './models';
import { useEffectOnce } from '@/hooks/useEffectOnce';
import { isDefined } from '@/utils';


interface SidebarPanelProps extends ISidebarProps {
  side: SidebarPanelPosition;
  allowFullCollapse: boolean;
  setIsOpenGlobal?: ((value: boolean) => void) | undefined;
}
export const SidebarPanel: FC<SidebarPanelProps> = (props) => {
  const { styles } = useStyles();
  const { side, allowFullCollapse, setIsOpenGlobal } = props;

  const { open, defaultOpen = true, onOpen, title, onClose, placeholder, content, className } = props;


  const isControllable = open !== undefined;

  const initialState = isControllable ? open : defaultOpen;


  useEffectOnce(() => {
    if (isDefined(setIsOpenGlobal)) setIsOpenGlobal(initialState);
  });


  const [isOpen, setIsOpen] = useState(initialState);
  const realOpen = isControllable ? open : isOpen;
  const rotation = side === 'right' ? (realOpen ? 0 : 180) : realOpen ? 180 : 0;


  const handleClick = (): void => {
    const handler = realOpen ? onClose : onOpen;
    if (isDefined(handler)) handler();
    if (!isControllable) {
      setIsOpen(!isOpen);
      if (isDefined(setIsOpenGlobal)) setIsOpenGlobal(!isOpen);
    };
  };

  const sideClassName = side === 'right' ? styles.sidebarContainerRight : styles.sidebarContainerLeft;

  return (
    <div
      className={classNames(sideClassName, { open: realOpen }, { 'allow-full-collapse': allowFullCollapse }, className)}
    >
      <div className={styles.sidebarHeader}>
        <div className={`${styles.sidebarHeaderTitle} ${side}`}>{typeof title === 'function' ? title() : title}</div>
        <div className={`${styles.sidebarHeaderBtn} ${side}`} onClick={handleClick}>
          {isDefined(placeholder) ? (
            <Tooltip title={placeholder} placement={side === 'left' ? 'right' : 'left'}>
              <RightOutlined rotate={rotation} className="toggle-open-btn" />
            </Tooltip>
          ) : (
            <RightOutlined rotate={rotation} className="toggle-open-btn" />
          )}
        </div>
      </div>
      <div className={`${styles.sidebarBody} scroll scroll-y`}>
        <div className={classNames(styles.sidebarBodyContent, { open: realOpen })}>
          {typeof content === 'function' ? content() : content}
        </div>
        {!allowFullCollapse && <div className={classNames(styles.sidebarBodyPlaceholder, { open: realOpen })} />}
      </div>
    </div>
  );
};
