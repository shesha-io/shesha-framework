import { defaultStyles as containerDefaultStyles } from '@/designer-components/container/data';
import { IComponentsContainer, IConfigurableFormComponent, IFlatComponentsStructure, IStyleValue } from '@/providers/form/models';
import { IContainerComponentProps } from '@/designer-components/container/interfaces';
import { nanoid } from '@/utils/uuid';
import { createHeaderTitle, HEADER_LAYOUT_NAME } from './utils';

const isContainerWithComponents = (c: IConfigurableFormComponent): c is IConfigurableFormComponent & { components: IConfigurableFormComponent[] } =>
  'components' in c && Array.isArray(c.components);

/** Style of a legacy header's layout row: the title on the left, the extra area on the right. */
export const getHeaderLayoutStyles = (): IStyleValue => containerDefaultStyles({
  display: 'flex', direction: 'horizontal', flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', justifyContent: 'space-between', gap: '8', width: '100%',
});

/** Style of a legacy header's extra area: the components after the title, in a row. */
export const getExtraAreaStyles = (): IStyleValue => containerDefaultStyles({
  display: 'flex', direction: 'horizontal', flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', gap: '8',
});

/** Latest version of the containers created here, so they are not migrated again as legacy ones. */
export const HEADER_CONTAINER_VERSION = 9;

/** Style of a new header's row: the title, and whatever is dropped next to it, side by side. */
export const getTitleRowStyles = (): IStyleValue => containerDefaultStyles({
  display: 'flex', direction: 'horizontal', flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', gap: '8', width: '100%',
});

/** A header row: a horizontal container, so components dropped in the header line up. */
export const createHeaderRow = (id: string, parentId: string, name: string, components: IConfigurableFormComponent[], styles: IStyleValue): IContainerComponentProps => ({
  id,
  type: 'container',
  propertyName: name,
  componentName: name,
  label: 'Header Layout',
  labelAlign: 'right',
  parentId,
  hidden: false,
  isDynamic: false,
  components: components.map((c) => ({ ...c, parentId: id })),
  desktop: { ...styles },
  tablet: { ...styles },
  mobile: { ...styles },
  version: HEADER_CONTAINER_VERSION,
});

/** A new card's or panel's header: a row holding its title, so more components can be dropped beside it. */
export const createTitleHeader = (headerId: string, rowId: string, titleId: string, titleName: string, title: string): IComponentsContainer => ({
  id: headerId,
  components: [createHeaderRow(rowId, headerId, HEADER_LAYOUT_NAME, [createHeaderTitle({ id: titleId, parentId: rowId, name: titleName, content: title })], getTitleRowStyles())],
});

const removeContents = (flatStructure: IFlatComponentsStructure, containerId: string): void => {
  (flatStructure.componentRelations[containerId] ?? []).forEach((id) => {
    removeContents(flatStructure, id);
    delete flatStructure.allComponents[id];
    delete flatStructure.componentRelations[id];
    delete flatStructure.parents[id];
  });
};

const register = (flatStructure: IFlatComponentsStructure, parentId: string, components: IConfigurableFormComponent[]): void => {
  flatStructure.componentRelations[parentId] = components.map((c) => c.id);
  components.forEach((c) => {
    flatStructure.allComponents[c.id] = c;
    flatStructure.parents[c.id] = parentId;
    register(flatStructure, c.id, isContainerWithComponents(c) ? c.components : []);
  });
};

/** Replaces whatever a header holds with a title header (see `createTitleHeader`), in the flat structure too. */
export const replaceWithTitleHeader = (flatStructure: IFlatComponentsStructure, headerId: string, titleName: string, title: string): IComponentsContainer => {
  removeContents(flatStructure, headerId);
  return addTitleHeader(flatStructure, headerId, titleName, title);
};

/** Creates a title header (see `createTitleHeader`) and adds it to the flat structure. */
export const addTitleHeader = (flatStructure: IFlatComponentsStructure, headerId: string, titleName: string, title: string): IComponentsContainer => {
  const header = createTitleHeader(headerId, nanoid(), nanoid(), titleName, title);
  register(flatStructure, headerId, header.components);
  return header;
};
