import { defaultStyles as containerDefaultStyles } from '@/designer-components/container/data';
import { IComponentsContainer, IFlatComponentsStructure, IStyleValue } from '@/providers/form/models';
import { nanoid } from '@/utils/uuid';
import { createHeaderTitle } from './utils';

/** Style of a legacy header's layout row: the title on the left, the extra area on the right. */
export const getHeaderLayoutStyles = (): IStyleValue => containerDefaultStyles({
  display: 'flex', direction: 'horizontal', flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', justifyContent: 'space-between', gap: '8',
});

/** Style of a legacy header's extra area: the components after the title, in a row. */
export const getExtraAreaStyles = (): IStyleValue => containerDefaultStyles({
  display: 'flex', direction: 'horizontal', flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', gap: '8',
});

/** A new card's or panel's header: its title, directly in the header container. */
export const createTitleHeader = (headerId: string, titleId: string, titleName: string, title: unknown): IComponentsContainer => ({
  id: headerId,
  components: [createHeaderTitle({ id: titleId, parentId: headerId, name: titleName, content: title })],
});

/** Creates a title header (see `createTitleHeader`) and adds it to the flat structure. */
export const addTitleHeader = (flatStructure: IFlatComponentsStructure, headerId: string, titleName: string, title: unknown): IComponentsContainer => {
  const header = createTitleHeader(headerId, nanoid(), titleName, title);
  const titleIds = header.components.map((c) => c.id);
  flatStructure.componentRelations[headerId] = titleIds;
  header.components.forEach((c) => {
    flatStructure.allComponents[c.id] = c;
    flatStructure.componentRelations[c.id] = [];
    flatStructure.parents[c.id] = headerId;
  });
  return header;
};
