import { FontSizeOutlined } from '@ant-design/icons';
import { FC } from 'react';
import { IToolboxComponent } from '@/interfaces';
import { HEADER_TITLE_TYPE, IHeaderTitleComponentProps } from './models';
import { getSettings } from './settingsForm';
import { useStyles } from './styles';

/** Everything typographic comes from the header the title sits in. */
const HeaderTitle: FC<{ model: IHeaderTitleComponentProps }> = ({ model }) => {
  const { styles } = useStyles();
  if (model.hidden === true) return null;
  return <span className={styles.shaHeaderTitle}>{model.content}</span>;
};

/**
 * Title of a card's or panel's header. Not in the toolbox: the card and panel create it in their header
 * (see `migrateCardHeaderLayout`, `migrateV9toV10`). It has no theme group or default styles, so the
 * theme's Text defaults never reach it - its font is the header's.
 */
const HeaderTitleComponent: IToolboxComponent<IHeaderTitleComponentProps> = {
  type: HEADER_TITLE_TYPE,
  name: 'Header Title',
  icon: <FontSizeOutlined />,
  isInput: false,
  isOutput: true,
  isHidden: true,
  requiredParent: {
    types: [{ type: 'card', container: 'header' }, { type: 'collapsiblePanel', container: 'header' }],
    message: 'A Header Title must be placed in the header of a layout component.',
  },
  Factory: ({ model }) => <HeaderTitle model={model} />,
  settingsFormMarkup: getSettings,
  initModel: (model) => ({ ...model, content: model.content ?? 'Title' }),
};

export default HeaderTitleComponent;
