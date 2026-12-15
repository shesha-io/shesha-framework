import { IConfigurableFormComponent, IStyleValue, IToolboxComponent } from '@/interfaces';
import { IConfigurableTheme } from '@/providers/theme/contexts';
import { IBackgroundValue } from '@/designer-components/_settings/utils/background/interfaces';
import { getEffectiveStyle, getGroupStyleForComponent, isEmptyBackground } from './style';
import { getHeaderGroupStyle } from '@/designer-components/_common/styles/headerStyles';

type WithCard = IStyleValue & { card?: IStyleValue };

const component = (getDefaultStyles: () => IStyleValue): IToolboxComponent =>
  ({ type: 'testComponent', themeGroup: 'input', getDefaultStyles }) as unknown as IToolboxComponent;

const model = (desktop?: IStyleValue): IConfigurableFormComponent =>
  ({ id: '1', type: 'testComponent', propertyName: 'test', desktop }) as unknown as IConfigurableFormComponent;

/** A layout component with a nested `card` style that inherits the body's background, as a tab card does. */
const withCard = (getDefaultStyles: () => IStyleValue = () => ({})): IToolboxComponent => ({
  type: 'testComponent',
  themeGroup: 'layout',
  nestedGroupStyles: { card: (body: IStyleValue) => (body.background ? { background: body.background } : {}) },
  getDefaultStyles,
}) as unknown as IToolboxComponent;

describe('getEffectiveStyle theme layers', () => {
  const theme: IConfigurableTheme = {
    font: { type: 'Roboto', color: '#111' },
    componentGroups: { input: { font: { size: 13 }, labelFont: { size: 20 } } },
    components: { testComponent: { font: { weight: '600' } } },
  };

  it('does not copy the application font into the component style', () => {
    const style = getEffectiveStyle(model(), 'desktop', theme, component(() => ({ font: { size: 14 } })));
    expect(style.font).toEqual({ type: 'Inter Variable', color: '#000', size: 13, weight: '600' });
  });

  it('lets component defaults, group, per-type and instance override each other, in that order', () => {
    const style = getEffectiveStyle(
      model({ font: { color: '#999' } }),
      'desktop',
      theme,
      component(() => ({ font: { type: 'Inter Variable', size: 14, weight: '400' } })),
    );
    expect(style.font).toEqual({ type: 'Inter Variable', color: '#999', size: 13, weight: '600' });
  });

  it('never applies the theme to settings forms', () => {
    const own = model({ font: { size: 11 } });
    expect(getEffectiveStyle(own, 'desktop', theme, component(() => ({})), true)).toBe(own);
  });

  it('keeps the group label font out of the component style', () => {
    const style = getEffectiveStyle(model(), 'desktop', theme, component(() => ({}))) as IStyleValue & { labelFont?: unknown };
    expect(style.labelFont).toBeUndefined();
  });
});

describe('getEffectiveStyle theme layers for nested styles', () => {
  // Precedence: instance > theme component > theme group, for a nested style as for the body.
  const red = { type: 'color', color: 'red' } as IBackgroundValue;
  const blue = { type: 'color', color: 'blue' } as IBackgroundValue;
  const green = { type: 'color', color: 'green' } as IBackgroundValue;
  const groupTheme = (components?: IConfigurableTheme['components']): IConfigurableTheme => ({
    componentGroups: { layout: { background: red } },
    ...(components ? { components } : {}),
  });

  it('lets a nested style inherit the theme component body over the group', () => {
    const style = getEffectiveStyle(model(), 'desktop', groupTheme({ testComponent: { background: blue } }), withCard()) as WithCard;
    expect(style.background).toMatchObject(blue);
    expect(style.card?.background).toMatchObject(blue);
  });

  it('keeps the theme component nested style over what it inherits from the component body', () => {
    const style = getEffectiveStyle(model(), 'desktop', groupTheme({ testComponent: { background: blue, card: { background: green } } as IStyleValue }), withCard()) as WithCard;
    expect(style.card?.background).toMatchObject(green);
  });

  it('keeps the instance nested style over the theme component', () => {
    const style = getEffectiveStyle(model({ card: { background: green } } as IStyleValue), 'desktop', groupTheme({ testComponent: { background: blue } }), withCard()) as WithCard;
    expect(style.card?.background).toMatchObject(green);
  });

  it('leaves the nested style to the group when the theme component sets no body style', () => {
    const style = getEffectiveStyle(model(), 'desktop', groupTheme(), withCard()) as WithCard;
    expect(style.card?.background).toMatchObject(red);
  });
});

describe('getEffectiveStyle theme layers for headers', () => {
  const panel = {
    type: 'testComponent',
    themeGroup: 'layout',
    nestedGroupStyles: { headerStyles: getHeaderGroupStyle },
    getDefaultStyles: () => ({ headerStyles: { font: { size: 14 } } }),
  } as unknown as IToolboxComponent;

  it('lets a header take the group header font over its defaults, without the application font', () => {
    const style = getEffectiveStyle(model(), 'desktop', {
      font: { type: 'Roboto', color: '#111' },
      componentGroups: { layout: { headerStyles: { font: { color: '#222' } } } },
    }, panel) as IStyleValue & { headerStyles?: IStyleValue };
    expect(style.headerStyles?.font).toEqual({ color: '#222', size: 14 });
    expect(style).not.toHaveProperty('headerStyles.headerStyles');
  });

  it('passes only border, background and padding from the theme component body to the header', () => {
    const blue = { type: 'color', color: 'blue' } as IBackgroundValue;
    const theme: IConfigurableTheme = {
      componentGroups: { layout: { background: { type: 'color', color: 'red' }, headerStyles: { font: { color: 'red' } } } },
      components: { testComponent: { background: blue, font: { color: 'blue' } } },
    };
    const style = getEffectiveStyle(model(), 'desktop', theme, panel) as IStyleValue & { headerStyles?: IStyleValue };
    expect(style.headerStyles?.background).toMatchObject(blue);
    expect(style.headerStyles?.font?.color).toBe('red');
  });
});

describe('getGroupStyleForComponent', () => {
  it('drops the parts of the group style that are not a component style', () => {
    expect(getGroupStyleForComponent({ font: { size: 13 }, labelFont: { size: 20 }, headerStyles: { font: { size: 18 } } }, undefined)).toEqual({ font: { size: 13 } });
  });
});

describe('empty theme backgrounds', () => {
  const gradient: IBackgroundValue = { type: 'gradient', gradient: { colors: ['#bcc41a', '#f1f5a4'] } };
  const white = (): IStyleValue => ({ background: { type: 'color', color: '#fff' }, card: { background: { type: 'color', color: '#fff' } } } as IStyleValue);

  it('isEmptyBackground is true when the chosen type has no value', () => {
    expect(isEmptyBackground({ type: 'color' })).toBe(true);
    expect(isEmptyBackground({ type: 'color', gradient: { colors: ['#000'] } })).toBe(true);
    expect(isEmptyBackground({ type: 'gradient', gradient: { colors: [] } })).toBe(true);
    expect(isEmptyBackground({ type: 'color', color: '#fff' })).toBe(false);
    expect(isEmptyBackground(gradient)).toBe(false);
  });

  it('a component default holding only a background type does not replace the group background', () => {
    const theme: IConfigurableTheme = {
      componentGroups: { layout: { background: gradient } },
      components: { testComponent: { background: { type: 'color' }, card: { background: { type: 'color', gradient: { colors: ['#1a61c4', '#fff'] } } } } as IStyleValue },
    };
    const style = getEffectiveStyle(model(), 'desktop', theme, withCard(white)) as WithCard;
    expect(style.background).toMatchObject(gradient);
    expect(style.card?.background).toMatchObject(gradient);
  });

  it('a component default with a real background still wins over the group', () => {
    const theme: IConfigurableTheme = {
      componentGroups: { layout: { background: gradient } },
      components: { testComponent: { background: { type: 'color', color: '#f00' } } },
    };
    expect(getEffectiveStyle(model(), 'desktop', theme, withCard(white)).background).toMatchObject({ type: 'color', color: '#f00' });
  });
});
