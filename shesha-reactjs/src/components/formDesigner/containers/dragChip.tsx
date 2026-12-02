import { FC, Ref } from 'react';
import { createPortal } from 'react-dom';
import { IToolboxComponentBase } from '@/interfaces';
import { createStyles } from '@/styles';
import ToolboxComponent from '../toolboxComponent';
import { designerClassNames } from '../styles/styles';

const useStyles = createStyles(({ css, token, iconPrefixCls }) => ({
  // kept off screen: the browser only takes a picture of it for the drag image; the padding leaves room for the shadow
  dragChip: css`
    position: fixed;
    top: 0;
    left: -10000px;
    padding: 8px;
    pointer-events: none;

    .${designerClassNames.shaToolboxComponent} {
      display: inline-flex;
      align-items: center;
      padding: 4px 10px;
      border: 1px solid ${token.colorBorderSecondary};
      border-radius: 6px;
      background: ${token.colorBgContainer};
      box-shadow: ${token.boxShadowSecondary};
      color: ${token.colorText};
      font-size: 13px;
      font-weight: 500;
      white-space: nowrap;

      .${iconPrefixCls} {
        margin-right: 6px;
      }
    }
  `,
}));

interface IDragChipProps {
  component: IToolboxComponentBase;
  ref?: Ref<HTMLDivElement> | undefined;
}

/** The toolbox item of a component (its icon and name), rendered for the browser to use as the drag image. */
export const DragChip: FC<IDragChipProps> = ({ component, ref }) => {
  const { styles } = useStyles();

  return createPortal(
    <div ref={ref} className={styles.dragChip}>
      <ToolboxComponent component={component} index={0} showTooltip={false} />
    </div>,
    document.body,
  );
};
