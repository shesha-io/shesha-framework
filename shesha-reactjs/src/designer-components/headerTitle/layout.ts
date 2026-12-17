import { defaultStyles as containerDefaultStyles } from '@/designer-components/container/data';
import { IComponentsContainer, IConfigurableFormComponent, IFlatComponentsStructure, isConfigurableFormComponent, IStyleValue, ValueOrCodeEvaluator } from '@/providers/form/models';
import { IContainerComponentProps } from '@/designer-components/container/interfaces';
import { nanoid } from '@/utils/uuid';
import { isDefined } from '@/utils/nullables';
import { createHeaderTitle, HEADER_LAYOUT_NAME } from './utils';

const isContainerWithComponents = (c: IConfigurableFormComponent): c is IConfigurableFormComponent & { components: IConfigurableFormComponent[] } =>
  'components' in c && Array.isArray(c.components);

export const getHeaderLayoutStyles = (): IStyleValue => containerDefaultStyles({
  display: 'flex', direction: 'horizontal', flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', justifyContent: 'space-between', gap: '8', width: '100%',
});

export const getExtraAreaStyles = (): IStyleValue => containerDefaultStyles({
  display: 'flex', direction: 'horizontal', flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', gap: '8',
});

// Latest container version, so these are not migrated again as legacy ones.
const HEADER_CONTAINER_VERSION = 9;

const getTitleRowStyles = (): IStyleValue => containerDefaultStyles({
  display: 'flex', direction: 'horizontal', flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', gap: '8', width: '100%',
});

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

export const createTitleHeader = (headerId: string, rowId: string, titleId: string, titleName: string, title: ValueOrCodeEvaluator<string>, rowName: string = HEADER_LAYOUT_NAME): IComponentsContainer => ({
  id: headerId,
  components: [createHeaderRow(rowId, headerId, rowName, [createHeaderTitle({ id: titleId, parentId: rowId, name: titleName, content: title })], getTitleRowStyles())],
});

// Component APIs are looked up by name, so a generated name must not take one already used in the form.
export const uniqueComponentName = (flatStructure: IFlatComponentsStructure, baseName: string): string => {
  const taken = new Set(Object.values(flatStructure.allComponents).map((c) => isConfigurableFormComponent(c) ? c.componentName : undefined));
  if (!taken.has(baseName)) return baseName;
  let index = 2;
  while (taken.has(`${baseName}${index}`)) index++;
  return `${baseName}${index}`;
};

export const isHeaderLayoutName = (name: string | undefined): boolean =>
  isDefined(name) && new RegExp(`^${HEADER_LAYOUT_NAME}\\d*$`).test(name);

const removeContents = (flatStructure: IFlatComponentsStructure, containerId: string): void => {
  (flatStructure.componentRelations[containerId] ?? []).forEach((id) => {
    removeContents(flatStructure, id);
    delete flatStructure.allComponents[id];
    delete flatStructure.componentRelations[id];
    delete flatStructure.parents[id];
  });
};

// Components already in the markup keep their own subtree, which earlier migrations may have changed.
export const registerInFlatMarkup = (flatStructure: IFlatComponentsStructure, parentId: string, components: IConfigurableFormComponent[]): void => {
  flatStructure.componentRelations[parentId] = components.map((c) => c.id);
  components.forEach((c) => {
    const isNew = !isDefined(flatStructure.allComponents[c.id]);
    flatStructure.allComponents[c.id] = c;
    flatStructure.parents[c.id] = parentId;
    if (isNew) registerInFlatMarkup(flatStructure, c.id, isContainerWithComponents(c) ? c.components : []);
  });
};

export const replaceWithTitleHeader = (flatStructure: IFlatComponentsStructure, headerId: string, titleName: string, title: ValueOrCodeEvaluator<string>): IComponentsContainer => {
  removeContents(flatStructure, headerId);
  return addTitleHeader(flatStructure, headerId, titleName, title);
};

export const addTitleHeader = (flatStructure: IFlatComponentsStructure, headerId: string, titleName: string, title: ValueOrCodeEvaluator<string>): IComponentsContainer => {
  const header = createTitleHeader(headerId, nanoid(), nanoid(), uniqueComponentName(flatStructure, titleName), title, uniqueComponentName(flatStructure, HEADER_LAYOUT_NAME));
  registerInFlatMarkup(flatStructure, headerId, header.components);
  return header;
};
