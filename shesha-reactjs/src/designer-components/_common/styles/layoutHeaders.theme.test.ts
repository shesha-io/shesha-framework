import { getComponentDefinitions } from '@/providers/form/defaults/toolboxComponents';
import { getEmptyFlatMarkup, IConfigurableFormComponent, IStyleValue } from '@/providers/form/models';
import { upgradeComponent } from '@/providers/form/utils';
import { IConfigurableTheme } from '@/providers/theme/contexts';
import { IBackgroundValue } from '@/designer-components/_settings/utils/background/interfaces';
import { IBorderValue } from '@/designer-components/_settings/utils/border/interfaces';
import { getEffectiveStyle } from '@/utils/style';
import { DeviceTypes } from '@/providers/canvas/contexts';

const color = (value: string): IBackgroundValue => ({ type: 'color', color: value });
const allBorder = (value: string): IBorderValue => ({ borderType: 'all', border: { all: { width: '2px', style: 'solid', color: value } } });

const layoutBody: IStyleValue = {
  background: color('#111111'),
  border: allBorder('#222222'),
  shadow: { blurRadius: 4, color: '#000', offsetX: 0, offsetY: 2, spreadRadius: 0 },
  stylingBoxJson: { _type: 'styleBox', paddingLeft: '13', paddingTop: '7', marginTop: '20', marginLeft: '9' },
};

const cases = [
  { type: 'card', nested: 'headerStyles', extra: {} },
  { type: 'collapsiblePanel', nested: 'headerStyles', extra: {} },
  { type: 'tabs', nested: 'card', extra: { tabs: [] } },
] as const;

describe.each(cases)('$type layout group and header styles', ({ type, nested, extra }) => {
  const definition = getComponentDefinitions().get(type);
  if (!definition) throw new Error(`${type} is not registered`);

  const create = (isNew: boolean, own: Partial<IConfigurableFormComponent> = {}): IConfigurableFormComponent => upgradeComponent(
    { id: type, type, propertyName: type, componentName: type, hidden: false, ...extra, ...(isNew ? {} : { version: 0 }), ...own } as IConfigurableFormComponent,
    definition, undefined, getEmptyFlatMarkup(), isNew,
  );

  const resolve = (model: IConfigurableFormComponent, theme: IConfigurableTheme, device: DeviceTypes = 'desktop'): { body: IStyleValue; header: IStyleValue } => {
    const style = getEffectiveStyle(model, device, theme, definition) as IStyleValue & Record<string, IStyleValue | undefined>;
    return { body: style, header: style[nested] ?? {} };
  };

  const group = (headerStyles?: IStyleValue): IConfigurableTheme => ({ componentGroups: { layout: { ...layoutBody, ...(headerStyles ? { headerStyles } : {}) } } });

  it('applies the layout group to the body', () => {
    const { body } = resolve(create(true), group());
    expect(body.background).toMatchObject(color('#111111'));
    expect(body.border?.border?.all).toMatchObject({ color: '#222222' });
  });

  it('gives the header the group body border, background and padding, but not its margin or shadow', () => {
    const { header } = resolve(create(true), group());
    expect(header.background).toMatchObject(color('#111111'));
    expect(header.border?.border?.all).toMatchObject({ color: '#222222' });
    expect(header.stylingBoxJson).toMatchObject({ paddingLeft: '13', paddingTop: '7' });
    expect(header.stylingBoxJson?.marginTop).not.toBe('20');
    expect(header.stylingBoxJson?.marginLeft).not.toBe('9');
    expect(header.shadow?.blurRadius).not.toBe(4);
  });

  it('lets the group header defaults override the body value by value', () => {
    const { body, header } = resolve(create(true), group({ background: color('#333333'), font: { size: 19 } }));
    expect(header.background).toMatchObject(color('#333333'));
    expect(header.font?.size).toBe(19);
    expect(header.border?.border?.all).toMatchObject({ color: '#222222' });
    expect(body.background).toMatchObject(color('#111111'));
    expect(body.font?.size).not.toBe(19);
    expect(body).not.toHaveProperty('headerStyles.headerStyles');
  });

  it('lets the theme component body reach the header over the group, and its own header style win over that', () => {
    const fromBody = resolve(create(true), { ...group({ font: { size: 19 } }), components: { [type]: { background: color('#444444') } } });
    expect(fromBody.header.background).toMatchObject(color('#444444'));
    expect(fromBody.header.font?.size).toBe(19);

    const ownHeader = resolve(create(true), { ...group(), components: { [type]: { background: color('#444444'), [nested]: { background: color('#555555') } } as IStyleValue } });
    expect(ownHeader.header.background).toMatchObject(color('#555555'));
    expect(ownHeader.body.background).toMatchObject(color('#444444'));
  });

  it('lets the instance header style win over the theme, per device', () => {
    const theme: IConfigurableTheme = { ...group({ background: color('#333333') }), components: { [type]: { [nested]: { background: color('#555555') } } as IStyleValue } };
    const model = create(true, { desktop: { [nested]: { background: color('#666666') } }, tablet: { [nested]: { background: color('#777777') } } } as Partial<IConfigurableFormComponent>);
    expect(resolve(model, theme).header.background).toMatchObject(color('#666666'));
    expect(resolve(model, theme, 'tablet').header.background).toMatchObject(color('#777777'));
  });

  it('ignores an empty background on the theme component header', () => {
    const theme: IConfigurableTheme = { ...group({ background: color('#333333') }), components: { [type]: { [nested]: { background: { type: 'color' } } } as IStyleValue } };
    expect(resolve(create(true), theme).header.background).toMatchObject(color('#333333'));
  });
});

describe('existing layout components keep their header look', () => {
  const theme: IConfigurableTheme = { componentGroups: { layout: { ...layoutBody, headerStyles: { background: color('#333333') } } } };

  it.each([
    ['card', 'headerStyles', {}],
    ['tabs', 'card', { tabs: [] }],
  ] as const)('%s ignores the group header defaults', (type, nested, extra) => {
    const definition = getComponentDefinitions().get(type);
    if (!definition) throw new Error(`${type} is not registered`);
    const model = upgradeComponent(
      { id: type, type, propertyName: type, componentName: type, hidden: false, version: 0, ...extra } as IConfigurableFormComponent,
      definition, undefined, getEmptyFlatMarkup(), false,
    );
    const style = getEffectiveStyle(model, 'desktop', theme, definition) as IStyleValue & Record<string, IStyleValue | undefined>;
    expect(style[nested]?.background).not.toMatchObject(color('#333333'));
  });
});

describe('card header line', () => {
  const definition = getComponentDefinitions().get('card');
  if (!definition) throw new Error('card is not registered');
  const card = (own: Partial<IConfigurableFormComponent> = {}): IConfigurableFormComponent => upgradeComponent(
    { id: 'card', type: 'card', propertyName: 'card', componentName: 'card', hidden: false, ...own } as IConfigurableFormComponent,
    definition, undefined, getEmptyFlatMarkup(), true,
  );
  const headerBorder = (model: IConfigurableFormComponent, theme: IConfigurableTheme): IStyleValue['border'] =>
    (getEffectiveStyle(model, 'desktop', theme, definition) as IStyleValue & { headerStyles?: IStyleValue }).headerStyles?.border;
  const theme: IConfigurableTheme = { componentGroups: { layout: { headerStyles: { border: allBorder('#222222') } } } };

  it('takes the theme header border over its default divider', () => {
    const border = headerBorder(card(), theme);
    expect(border?.borderType).toBe('all');
    expect(border?.border?.all).toMatchObject({ color: '#222222' });
    expect(border?.border?.bottom).toBeUndefined();
  });

  it('keeps its own bottom line over the theme header border', () => {
    const own = { desktop: { headerStyles: { border: { border: { bottom: { color: '#ff0000' } } } } } } as Partial<IConfigurableFormComponent>;
    expect(headerBorder(card(own), theme)?.border?.bottom).toMatchObject({ color: '#ff0000' });
  });
});
