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

  it('leaves the tab cards of new tabs to the theme', () => {
    const model = upgradeComponent(tabs(-1), tabsDefinition, undefined, getEmptyFlatMarkup(), true) as ITabsComponentProps;
    expect((model.desktop as ITabsComponentProps).card?.stylingBoxJson).toBeUndefined();
  });
});
