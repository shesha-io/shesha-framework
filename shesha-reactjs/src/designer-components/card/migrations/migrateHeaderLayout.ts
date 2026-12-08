import { SettingsMigrationContext } from "@/interfaces";
import { nanoid } from "@/utils/uuid";
import { isConfigurableFormComponent } from "@/providers/form/models";
import { createHeaderTitle, HEADER_LAYOUT_NAME } from "@/designer-components/headerTitle/utils";
import { addTitleHeader, createHeaderRow, getExtraAreaStyles, getHeaderLayoutStyles } from "@/designer-components/headerTitle/layout";
import { isDefined } from "@/utils/nullables";
import { ICardComponentProps } from "../interfaces";

export const CARD_HEADER_LAYOUT_NAME = HEADER_LAYOUT_NAME;

const CARD_TITLE_NAME = 'cardLabel';

/**
 * Turns the card's heading into a configurable header, as a panel's (see the panel's `migrateV9toV10`):
 * the header container holds a `headerLayout` row with the heading as a header title on the left and
 * the components previously in the header (antd's `extra`) in an `extraArea` on the right. A new card gets
 * a row holding just its title. The components in the header are always kept.
 */
export const migrateCardHeaderLayout = (prev: ICardComponentProps, context: SettingsMigrationContext): ICardComponentProps => {
  const { flatStructure } = context;
  const header = prev.header;

  const alreadyMigrated = header?.components?.some((c) => c.type === 'container' && c.componentName === CARD_HEADER_LAYOUT_NAME) === true ||
    (isDefined(header) && (flatStructure.componentRelations[header.id] ?? []).some((id) => {
      const component = flatStructure.allComponents[id];
      return isConfigurableFormComponent(component) && component.componentName === CARD_HEADER_LAYOUT_NAME;
    }));
  if (alreadyMigrated) return prev;

  // Only a plain text heading carries over to the title.
  const heading = typeof prev.label === 'string' ? prev.label : '';

  if (context.isNew === true)
    return { ...prev, header: addTitleHeader(flatStructure, header?.id ?? nanoid(), CARD_TITLE_NAME, heading) };

  // An existing card with no heading and nothing in its header showed no header: keep it that way.
  const existingCount = isDefined(header) ? (flatStructure.componentRelations[header.id] ?? header.components ?? []).length : 0;
  if (heading === '' && existingCount === 0) return prev;

  const headerId = header?.id ?? nanoid();
  const headerLayoutId = nanoid();
  const labelTextId = nanoid();
  const extraAreaId = nanoid();

  const extraAreaStyles = getExtraAreaStyles();
  const headerLayoutStyles = getHeaderLayoutStyles();

  // The components already in the header: from the flat structure (designer / stored markup), else the tree.
  const existingIds = flatStructure.componentRelations[headerId] ?? header?.components?.map((c) => c.id) ?? [];
  const existingComponents = existingIds
    .map((id) => flatStructure.allComponents[id] ?? header?.components?.find((c) => c.id === id))
    .filter(isConfigurableFormComponent)
    .map((c) => ({ ...c, parentId: extraAreaId }));

  const labelText = createHeaderTitle({ id: labelTextId, parentId: headerLayoutId, name: CARD_TITLE_NAME, content: heading });

  const extraArea = { ...createHeaderRow(extraAreaId, headerLayoutId, 'extraArea', existingComponents, extraAreaStyles), label: 'Extra Area' };
  const headerLayout = createHeaderRow(headerLayoutId, headerId, CARD_HEADER_LAYOUT_NAME, [labelText, extraArea], headerLayoutStyles);

  flatStructure.allComponents[labelTextId] = labelText;
  flatStructure.allComponents[extraAreaId] = extraArea;
  flatStructure.allComponents[headerLayoutId] = headerLayout;
  flatStructure.componentRelations[headerId] = [headerLayoutId];
  flatStructure.componentRelations[headerLayoutId] = [labelTextId, extraAreaId];
  flatStructure.componentRelations[labelTextId] = [];
  flatStructure.componentRelations[extraAreaId] = existingComponents.map((c) => c.id);
  existingComponents.forEach((c) => {
    flatStructure.allComponents[c.id] = c;
  });
  const { parents } = flatStructure;
  parents[headerLayoutId] = headerId;
  parents[labelTextId] = headerLayoutId;
  parents[extraAreaId] = headerLayoutId;
  existingComponents.forEach((c) => {
    parents[c.id] = extraAreaId;
  });

  return { ...prev, header: { id: headerId, components: [headerLayout] } };
};
