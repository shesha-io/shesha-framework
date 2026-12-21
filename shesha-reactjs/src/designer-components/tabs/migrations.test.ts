import { getEmptyFlatMarkup, IConfigurableFormComponent } from '@/providers/form/models';
import { upgradeComponent } from '@/providers/form/utils';
import { IToolboxComponent } from '@/interfaces';
import TabsComponent from './index';
import { ITabsComponentProps } from './models';
import { defaultCardStyles, defaultStyles } from './utils';

const tabsDefinition = TabsComponent as unknown as IToolboxComponent;

const tabs = (version: number): IConfigurableFormComponent => ({
  id: 'tabs', type: 'tabs', componentName: 'tabs', propertyName: 'tabs', hidden: false, version, tabs: [],
  desktop: { card: { font: { size: 14 } } },
} as IConfigurableFormComponent);

describe('tabs migrator', () => {
  it('keeps the selected tab of existing tabs looking like the content', () => {
    const model = upgradeComponent(tabs(11), tabsDefinition, undefined, getEmptyFlatMarkup()) as ITabsComponentProps;
    expect(model.card?.activeMatchesContent).toBe(true);
    expect((model.desktop as ITabsComponentProps).card).toMatchObject({ font: { size: 14 }, activeMatchesContent: true });
  });

  it('gives new tabs the card styles on the selected tab', () => {
    const model = upgradeComponent(tabs(-1), tabsDefinition, undefined, getEmptyFlatMarkup(), true) as ITabsComponentProps;
    expect(model.card?.activeMatchesContent).toBeUndefined();
  });

  it('pins the old tab card look on existing tabs, under their own card styles', () => {
    const model = upgradeComponent({ ...tabs(12), tabType: 'line', size: 'small' } as IConfigurableFormComponent, tabsDefinition, undefined, getEmptyFlatMarkup()) as ITabsComponentProps;
    const card = (model.desktop as ITabsComponentProps).card;
    expect(card?.font).toEqual({ size: 14 });
    expect(card?.stylingBoxJson).toEqual({ _type: 'styleBox', paddingTop: '8', paddingBottom: '8', paddingLeft: '0', paddingRight: '0' });
    expect(card?.border).toEqual(defaultStyles.border);
    expect((model.tablet as ITabsComponentProps).card?.background).toEqual(defaultCardStyles.background);
  });

  it('keeps the selected tab looking like the content on existing tabs saved without desktop styles', () => {
    const { desktop: _desktop, ...noDesktop } = tabs(11);
    const model = upgradeComponent(noDesktop as IConfigurableFormComponent, tabsDefinition, undefined, getEmptyFlatMarkup()) as ITabsComponentProps;
    expect((model.desktop as ITabsComponentProps).card?.activeMatchesContent).toBe(true);
  });

  it('pins tablet and mobile cards from desktop where they have no styles of their own', () => {
    const background = { type: 'color', color: '#123456' } as const;
    const border = { borderType: 'all', border: { all: { width: '3px', style: 'solid', color: '#00ff00' } } } as const;
    const model = upgradeComponent({
      ...tabs(12),
      desktop: { border, card: { background } },
      mobile: { card: { font: { size: 18 } } },
    } as unknown as IConfigurableFormComponent, tabsDefinition, undefined, getEmptyFlatMarkup()) as ITabsComponentProps;
    const tablet = (model.tablet as ITabsComponentProps).card;
    const mobile = (model.mobile as ITabsComponentProps).card;
    expect(tablet?.background).toEqual(background);
    expect(tablet?.border).toEqual(border);
    expect(mobile?.background).toEqual(background);
    expect(mobile?.font).toEqual({ size: 18 });
  });

  it('leaves the tab cards of new tabs to the theme', () => {
    const model = upgradeComponent(tabs(-1), tabsDefinition, undefined, getEmptyFlatMarkup(), true) as ITabsComponentProps;
    expect((model.desktop as ITabsComponentProps).card?.stylingBoxJson).toBeUndefined();
  });
});
