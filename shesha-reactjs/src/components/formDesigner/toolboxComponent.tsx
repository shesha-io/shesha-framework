import { FC } from 'react';
import { InfoCircleOutlined } from '@ant-design/icons';
import { IToolboxComponentBase } from '@/interfaces';
import { Show } from '@/components/show';
import { Space, Tooltip } from 'antd';
import { useStyles } from './styles/styles';

interface IProps {
  component: IToolboxComponentBase;
  index: number;
  /** Shows the info icon with the component's tooltip, when it has one. */
  showTooltip?: boolean | undefined;
}

const ToolbarComponent: FC<IProps> = ({ component, showTooltip = true }) => {
  const { styles } = useStyles();

  return (
    <div className={styles.shaToolboxComponent}>
      <div>
        {component.icon}
        <Space size="small">
          <span>{component.name}</span>

          <Show when={showTooltip && Boolean(component.tooltip)}>
            <Tooltip title={component.tooltip}>
              <InfoCircleOutlined />
            </Tooltip>
          </Show>
        </Space>
      </div>
    </div>
  );
};

export default ToolbarComponent;
