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

  it('leaves the subtree of an existing header container as the markup has it', () => {
    const flat = getEmptyFlatMarkup();
    const group = { id: 'grp', type: 'container', propertyName: 'grp', componentName: 'grp', parentId: 'header', hidden: false, components: [{ ...button, id: 'stale', parentId: 'grp' }] } as IConfigurableFormComponent;
    const migratedChild = { ...button, id: 'child', parentId: 'grp', label: 'migrated' } as IConfigurableFormComponent;
    flat.allComponents['grp'] = group;
    flat.allComponents['child'] = migratedChild;
    flat.componentRelations['header'] = ['grp'];
    flat.componentRelations['grp'] = ['child'];
    flat.parents['child'] = 'grp';

    migrateCardHeaderLayout({ ...oldCard(), header: { id: 'header', components: [group] } }, { flatStructure: flat, componentId: 'card' });

    expect(flat.componentRelations['grp']).toEqual(['child']);
    expect(flat.allComponents['child']).toBe(migratedChild);
    expect(flat.allComponents['stale']).toBeUndefined();
  });

  it('keeps the header components of a card with a JS-configured heading, moving the heading to the title unevaluated', () => {
    const flat = getEmptyFlatMarkup();
    flat.allComponents['btn'] = button;
    flat.componentRelations['header'] = ['btn'];
    const jsLabel = { _mode: 'code', _code: 'return "x";', _value: '' };
    migrateCardHeaderLayout(Object.assign(oldCard(), { label: jsLabel }), { flatStructure: flat, componentId: 'card' });
    const layoutId = flat.componentRelations['header'][0] ?? '';
    const [textId, extraId] = flat.componentRelations[layoutId] ?? [];
    expect(flat.allComponents[textId ?? '']).toMatchObject({ type: 'headerTitle', content: jsLabel });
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

  it('migrates a header holding a non-container named like a header layout', () => {
    const flat = getEmptyFlatMarkup();
    const lookalike = { ...button, id: 'btn', componentName: 'headerLayout2' } as IConfigurableFormComponent;
    flat.allComponents['btn'] = lookalike;
    flat.componentRelations['header'] = ['btn'];
    const result = migrateCardHeaderLayout({ ...oldCard(), header: { id: 'header', components: [] } }, { flatStructure: flat, componentId: 'card' });
    expect(result.header?.components?.[0]?.type).toBe('container');
    expect(flat.allComponents['btn'].parentId).not.toBe('header');
  });

  it('links a header it creates to the card', () => {
    const flat = getEmptyFlatMarkup();
    const { header: _header, ...noHeader } = oldCard();
    const result = migrateCardHeaderLayout(noHeader, { flatStructure: flat, componentId: 'card' });
    expect(flat.parents[result.header?.id ?? '']).toBe('card');
  });

  it('names the header parts uniquely in the form, leaving names already taken to their components', () => {
    const flat = getEmptyFlatMarkup();
    const taken = { id: 'other', type: 'headerTitle', propertyName: 'cardLabel', componentName: 'cardLabel', parentId: 'x', hidden: false } as IConfigurableFormComponent;
    flat.allComponents['other'] = taken;
    migrateCardHeaderLayout({ ...oldCard('One'), id: 'card1', header: { id: 'h1', components: [] } }, { flatStructure: flat, componentId: 'card1', isNew: true });
    const second = migrateCardHeaderLayout({ ...oldCard('Two'), id: 'card2', header: { id: 'h2', components: [] } }, { flatStructure: flat, componentId: 'card2', isNew: true });

    const names = Object.values(flat.allComponents).map((c) => (c as IConfigurableFormComponent).componentName);
    expect(new Set(names).size).toBe(names.length);
    expect(flat.allComponents['other']).toBe(taken);
    expect(second.header?.components?.[0]?.componentName).toBe(`${CARD_HEADER_LAYOUT_NAME}2`);
    expect(migrateCardHeaderLayout(second, { flatStructure: flat, componentId: 'card2' })).toBe(second);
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
