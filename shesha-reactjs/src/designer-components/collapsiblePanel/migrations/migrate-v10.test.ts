import { getEmptyFlatMarkup } from '@/providers/form/models';
import { ICollapsiblePanelComponentProps } from '../interfaces';
import { migrateV9toV10, PANEL_TITLE_NAME } from './migrate-v10';

const panel = (): ICollapsiblePanelComponentProps => ({
  id: 'panel', type: 'collapsiblePanel', propertyName: 'panel', componentName: 'panel', label: 'My panel', hidden: false,
  header: { id: 'header', components: [] },
  content: { id: 'content', components: [] },
});

describe('migrateV9toV10', () => {
  it('puts the title of a new panel directly in its header', () => {
    const flat = getEmptyFlatMarkup();
    const result = migrateV9toV10(panel(), { flatStructure: flat, componentId: 'panel', isNew: true });
    const titleId = result.header?.components?.[0]?.id ?? '';
    expect(result.header?.components).toHaveLength(1);
    expect(flat.componentRelations['header']).toEqual([titleId]);
    expect(flat.allComponents[titleId]).toMatchObject({ type: 'headerTitle', componentName: PANEL_TITLE_NAME, content: 'My panel', parentId: 'header' });
  });

  it('wraps the title of an existing panel in a header layout', () => {
    const result = migrateV9toV10(panel(), { flatStructure: getEmptyFlatMarkup(), componentId: 'panel' });
    expect(result.header?.components?.[0]?.componentName).toBe('headerLayout');
  });
});
