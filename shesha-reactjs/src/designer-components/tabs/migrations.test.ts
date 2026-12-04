import { getEmptyFlatMarkup, IConfigurableFormComponent } from '@/providers/form/models';
import { upgradeComponent } from '@/providers/form/utils';
import { IToolboxComponent } from '@/interfaces';
import TabsComponent from './index';
import { ITabsComponentProps } from './models';

const tabsDefinition = TabsComponent as unknown as IToolboxComponent;

const tabs = (version: number): IConfigurableFormComponent => ({
  id: 'tabs', type: 'tabs', componentName: 'tabs', propertyName: 'tabs', hidden: false, version, tabs: [],
  desktop: { card: { font: { size: 14 } } },
} as IConfigurableFormComponent);

describe('tabs migrator', () => {
  it('keeps the selected tab of existing tabs looking like the content', () => {
    const model = upgradeComponent(tabs(11), tabsDefinition, undefined, getEmptyFlatMarkup()) as ITabsComponentProps;
    expect(model.card?.activeMatchesContent).toBe(true);
    expect((model.desktop as ITabsComponentProps).card).toEqual({ font: { size: 14 }, activeMatchesContent: true });
  });

  it('gives new tabs the card styles on the selected tab', () => {
    const model = upgradeComponent(tabs(-1), tabsDefinition, undefined, getEmptyFlatMarkup(), true) as ITabsComponentProps;
    expect(model.card?.activeMatchesContent).toBeUndefined();
  });
});
