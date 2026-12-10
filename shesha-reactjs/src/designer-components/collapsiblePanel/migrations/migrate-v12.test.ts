import { getEmptyFlatMarkup, IConfigurableFormComponent, IFlatComponentsStructure, isConfigurableFormComponent } from '@/providers/form/models';
import { ICollapsiblePanelComponentProps } from '../interfaces';
import { migrateV9toV10 } from './migrate-v10';
import { migrateV11toV12, PANEL_TITLE_NAME } from './migrate-v12';

const panel = (): ICollapsiblePanelComponentProps => ({
  id: 'panel', type: 'collapsiblePanel', propertyName: 'panel', componentName: 'panel', label: 'My panel', hidden: false,
  header: { id: 'header', components: [] },
  content: { id: 'content', components: [] },
});

/** A panel as `migrateV9toV10` leaves it: its title a Text in the header layout. */
const withHeaderLayout = (flat: IFlatComponentsStructure, isNew?: boolean): ICollapsiblePanelComponentProps =>
  migrateV9toV10(panel(), { flatStructure: flat, componentId: 'panel', isNew });

const titleText = (flat: IFlatComponentsStructure): IConfigurableFormComponent => {
  const title = Object.values(flat.allComponents).filter(isConfigurableFormComponent).find((c) => c.componentName === PANEL_TITLE_NAME);
  if (!title) throw new Error('no title');
  return title;
};

describe('migrateV11toV12', () => {
  it('gives a new panel a header row holding just its title, in place of the Text title and extra area', () => {
    const flat = getEmptyFlatMarkup();
    const result = migrateV11toV12(withHeaderLayout(flat, true), { flatStructure: flat, componentId: 'panel', isNew: true });
    const rowId = result.header?.components?.[0]?.id ?? '';
    const [titleId, ...others] = flat.componentRelations[rowId] ?? [];
    expect(flat.componentRelations['header']).toEqual([rowId]);
    expect(flat.allComponents[rowId]).toMatchObject({ type: 'container', parentId: 'header', desktop: { display: 'flex', flexDirection: 'row' } });
    expect(others).toEqual([]);
    expect(flat.allComponents[titleId ?? '']).toMatchObject({ type: 'headerTitle', componentName: PANEL_TITLE_NAME, content: 'My panel', parentId: rowId });
    expect(flat.parents[titleId ?? '']).toBe(rowId);
    expect(Object.values(flat.allComponents).filter(isConfigurableFormComponent).filter((c) => c.type === 'text')).toEqual([]);
  });

  it('leaves the Text title of an existing panel as it is', () => {
    const flat = getEmptyFlatMarkup();
    const prev = withHeaderLayout(flat);
    const before = structuredClone(flat);
    expect(migrateV11toV12(prev, { flatStructure: flat, componentId: 'panel' })).toBe(prev);
    expect(flat).toEqual(before);
    expect(titleText(flat).type).toBe('text');
  });
});
