import { getEmptyFlatMarkup, IConfigurableFormComponent, IStyleValue } from '@/providers/form/models';
import { upgradeComponent } from '@/providers/form/utils';
import { IToolboxComponent } from '@/interfaces';
import { IConfigurableTheme } from '@/providers/theme/contexts';
import { getEffectiveStyle } from '@/utils/style';
import TabsComponent from './index';

const definition = TabsComponent as unknown as IToolboxComponent;

const theme: IConfigurableTheme = {
  componentGroups: {
    layout: {
      border: { borderType: 'all', border: { all: { width: 2, style: 'solid', color: '#0a0' } } },
      background: { type: 'color', color: '#eef' },
      headerStyles: { background: { type: 'color', color: '#fde' } },
    },
  },
};

const tabs = (isNew: boolean): IConfigurableFormComponent => upgradeComponent(
  { id: 'tabs', type: 'tabs', propertyName: 'tabs', componentName: 'tabs', hidden: false, tabs: [], ...(isNew ? {} : { version: 3 }) } as IConfigurableFormComponent,
  definition, undefined, getEmptyFlatMarkup(), isNew,
);

const cardStyle = (model: IConfigurableFormComponent): IStyleValue | undefined =>
  (getEffectiveStyle(model, 'desktop', theme, definition) as IStyleValue & { card?: IStyleValue }).card;

describe('tabs theme inheritance', () => {
  it('gives the tab cards of new tabs the theme header, over the body it otherwise follows', () => {
    const card = cardStyle(tabs(true));
    expect(card?.background).toMatchObject({ type: 'color', color: '#fde' });
    expect(card?.border).toEqual(theme.componentGroups?.layout?.border);
  });

  it('keeps the tab cards of existing tabs as they looked, whatever the theme header says', () => {
    const card = cardStyle(tabs(false));
    expect(card?.background).not.toMatchObject({ color: '#fde' });
    expect(card?.border).not.toEqual(theme.componentGroups?.layout?.border);
  });
});
