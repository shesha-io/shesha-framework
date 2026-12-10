import { getEmptyFlatMarkup, IConfigurableFormComponent } from '@/providers/form/models';
import { upgradeComponent } from '@/providers/form/utils';
import CardComponent from '../index';
import { ICardComponentProps } from '../interfaces';
import { CARD_HEADER_LAYOUT_NAME, migrateCardHeaderLayout } from './migrateHeaderLayout';
import { legacyHeaderStyles } from '../utils';

const button = { id: 'btn', type: 'button', propertyName: 'btn', componentName: 'btn', parentId: 'header', hidden: false } as IConfigurableFormComponent;

const oldCard = (label: ICardComponentProps['label'] = 'My card'): ICardComponentProps => ({
  id: 'card', type: 'card', propertyName: 'card', componentName: 'card', label, hidden: false,
  header: { id: 'header', components: [button] },
  content: { id: 'content', components: [] },
});

describe('migrateCardHeaderLayout', () => {
  it('wraps the heading and the existing header components in a header layout', () => {
    const flat = getEmptyFlatMarkup();
    flat.allComponents['btn'] = button;
    flat.componentRelations['header'] = ['btn'];

    const result = migrateCardHeaderLayout(oldCard(), { flatStructure: flat, componentId: 'card' });

    const layoutId = flat.componentRelations['header'][0] ?? '';
    const layout = flat.allComponents[layoutId];
    expect((layout as IConfigurableFormComponent | undefined)?.componentName).toBe(CARD_HEADER_LAYOUT_NAME);
    expect(result.header?.components?.[0]?.id).toBe(layoutId);

    const [textId, extraId] = flat.componentRelations[layoutId] ?? [];
    expect(flat.allComponents[textId ?? '']).toMatchObject({ type: 'headerTitle', content: 'My card', parentId: layoutId });
    expect(flat.allComponents[extraId ?? '']).toMatchObject({ type: 'container', componentName: 'extraArea' });
    expect(flat.componentRelations[extraId ?? '']).toEqual(['btn']);
    expect(flat.allComponents['btn'].parentId).toBe(extraId);
    expect(flat.parents[layoutId]).toBe('header');
    expect(flat.parents['btn']).toBe(extraId);
  });

  it('keeps the header components of a card whose heading is not plain text, with an empty title', () => {
    const flat = getEmptyFlatMarkup();
    flat.allComponents['btn'] = button;
    flat.componentRelations['header'] = ['btn'];
    const jsLabel = { _mode: 'code', _code: 'return "x";', _value: '' };
    migrateCardHeaderLayout(Object.assign(oldCard(), { label: jsLabel }), { flatStructure: flat, componentId: 'card' });
    const layoutId = flat.componentRelations['header'][0] ?? '';
    const [textId, extraId] = flat.componentRelations[layoutId] ?? [];
    expect(flat.allComponents[textId ?? '']).toMatchObject({ type: 'headerTitle', content: '' });
    expect(flat.componentRelations[extraId ?? '']).toEqual(['btn']);
    expect(flat.allComponents['btn'].parentId).toBe(extraId);
  });

  it('leaves an existing card with no heading and an empty header without a header', () => {
    const flat = getEmptyFlatMarkup();
    const card = { ...oldCard(''), header: { id: 'header', components: [] } };
    expect(migrateCardHeaderLayout(card, { flatStructure: flat, componentId: 'card' })).toBe(card);
    expect(flat.componentRelations['header']).toBeUndefined();
  });

  it('gives a new card a header row holding just its title', () => {
    const flat = getEmptyFlatMarkup();
    const card = { ...oldCard('New card'), header: { id: 'header', components: [] } };
    const result = migrateCardHeaderLayout(card, { flatStructure: flat, componentId: 'card', isNew: true });
    const rowId = result.header?.components?.[0]?.id ?? '';
    const titleIds = flat.componentRelations[rowId] ?? [];
    expect(flat.componentRelations['header']).toEqual([rowId]);
    expect(flat.allComponents[rowId]).toMatchObject({ type: 'container', componentName: CARD_HEADER_LAYOUT_NAME, parentId: 'header' });
    expect(titleIds).toHaveLength(1);
    expect(flat.allComponents[titleIds[0] ?? '']).toMatchObject({ type: 'headerTitle', content: 'New card', parentId: rowId });
    expect(flat.parents[titleIds[0] ?? '']).toBe(rowId);
  });

  it('runs only once', () => {
    const flat = getEmptyFlatMarkup();
    const once = migrateCardHeaderLayout(oldCard(), { flatStructure: flat, componentId: 'card' });
    const relations = { ...flat.componentRelations };
    const twice = migrateCardHeaderLayout(once, { flatStructure: flat, componentId: 'card' });
    expect(twice).toBe(once);
    expect(flat.componentRelations).toEqual(relations);
  });
});

describe('card migrator', () => {
  it('pins the legacy header look on existing cards', () => {
    const model = upgradeComponent({ ...oldCard(), version: 5 } as IConfigurableFormComponent, CardComponent, undefined, getEmptyFlatMarkup()) as ICardComponentProps;
    expect(model.desktop?.headerStyles).toEqual(legacyHeaderStyles());
    expect(model.mobile?.headerStyles).toEqual(legacyHeaderStyles());
    // Its line under the head stays, whatever the theme's Header Defaults say.
    expect(model.desktop?.headerStyles?.border?.hideBorder).toBe(false);
  });

  it('migrates a v5 card saved without a header or device styles', () => {
    const { header: _header, ...noHeader } = oldCard();
    const flat = getEmptyFlatMarkup();
    const model = upgradeComponent({ ...noHeader, version: 5 } as IConfigurableFormComponent, CardComponent, undefined, flat) as ICardComponentProps;
    const layout = model.header?.components?.[0];
    expect(layout?.componentName).toBe(CARD_HEADER_LAYOUT_NAME);
    expect(flat.componentRelations[model.header?.id ?? '']).toEqual([layout?.id]);
    expect(model.tablet?.headerStyles).toEqual(legacyHeaderStyles());
  });

  it('keeps device header styles a v5 card already has over the legacy look', () => {
    const font = { size: 20 };
    const model = upgradeComponent({ ...oldCard(), version: 5, desktop: { headerStyles: { font } } } as unknown as IConfigurableFormComponent, CardComponent, undefined, getEmptyFlatMarkup()) as ICardComponentProps;
    expect(model.desktop?.headerStyles?.font).toEqual(font);
    expect(model.desktop?.headerStyles?.border).toEqual(legacyHeaderStyles().border);
  });

  it('leaves new cards to the theme and the component defaults', () => {
    const model = upgradeComponent(oldCard() as IConfigurableFormComponent, CardComponent, undefined, getEmptyFlatMarkup(), true) as ICardComponentProps;
    expect(model.desktop?.headerStyles).toBeUndefined();
    expect(model.header?.components?.map((c) => c.type)).toEqual(['container']);
  });
});
