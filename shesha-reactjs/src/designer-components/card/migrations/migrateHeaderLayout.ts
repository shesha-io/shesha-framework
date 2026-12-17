import { SettingsMigrationContext } from "@/interfaces";
import { nanoid } from "@/utils/uuid";
import { isConfigurableFormComponent, ValueOrCodeEvaluator } from "@/providers/form/models";
import { createHeaderTitle, HEADER_LAYOUT_NAME } from "@/designer-components/headerTitle/utils";
import { addTitleHeader, createHeaderRow, getExtraAreaStyles, getHeaderLayoutStyles, isHeaderLayoutName, registerInFlatMarkup, uniqueComponentName } from "@/designer-components/headerTitle/layout";
import { isPropertySettings } from "@/designer-components/_settings/utils/utils";
import { isDefined } from "@/utils/nullables";
import { ICardComponentProps } from "../interfaces";

export const CARD_HEADER_LAYOUT_NAME = HEADER_LAYOUT_NAME;

const CARD_TITLE_NAME = 'cardLabel';

// Moves the heading into a header title and the header's components (antd `extra`) into an `extraArea`, as the panel's migrateV9toV10.
export const migrateCardHeaderLayout = (prev: ICardComponentProps, context: SettingsMigrationContext): ICardComponentProps => {
  const { flatStructure } = context;
  const header = prev.header;

  const alreadyMigrated = header?.components?.some((c) => c.type === 'container' && isHeaderLayoutName(c.componentName)) === true ||
    (isDefined(header) && (flatStructure.componentRelations[header.id] ?? []).some((id) => {
      const component = flatStructure.allComponents[id];
      return isConfigurableFormComponent(component) && isHeaderLayoutName(component.componentName);
    }));
  if (alreadyMigrated) return prev;

  // A JS-configured heading is moved as is, so the title still evaluates it.
  const label: unknown = prev.label;
  const heading: ValueOrCodeEvaluator<string> = typeof label === 'string' || isPropertySettings<string>(label) ? label : '';

  const headerId = header?.id ?? nanoid();
  if (!isDefined(header)) flatStructure.parents[headerId] = prev.id;

  if (context.isNew === true)
    return { ...prev, header: addTitleHeader(flatStructure, headerId, CARD_TITLE_NAME, heading) };

  // A card with no heading and nothing in its header showed no header.
  const existingCount = isDefined(header) ? (flatStructure.componentRelations[header.id] ?? header.components ?? []).length : 0;
  if (heading === '' && existingCount === 0) {
    if (!isDefined(header)) delete flatStructure.parents[headerId];
    return prev;
  }

  const headerLayoutId = nanoid();
  const labelTextId = nanoid();
  const extraAreaId = nanoid();

  const extraAreaStyles = getExtraAreaStyles();
  const headerLayoutStyles = getHeaderLayoutStyles();

  const existingIds = flatStructure.componentRelations[headerId] ?? header?.components?.map((c) => c.id) ?? [];
  const existingComponents = existingIds
    .map((id) => flatStructure.allComponents[id] ?? header?.components?.find((c) => c.id === id))
    .filter(isConfigurableFormComponent)
    .map((c) => ({ ...c, parentId: extraAreaId }));

  const labelText = createHeaderTitle({ id: labelTextId, parentId: headerLayoutId, name: uniqueComponentName(flatStructure, CARD_TITLE_NAME), content: heading });

  const extraArea = { ...createHeaderRow(extraAreaId, headerLayoutId, uniqueComponentName(flatStructure, 'extraArea'), existingComponents, extraAreaStyles), label: 'Extra Area' };
  const headerLayout = createHeaderRow(headerLayoutId, headerId, uniqueComponentName(flatStructure, CARD_HEADER_LAYOUT_NAME), [labelText, extraArea], headerLayoutStyles);

  registerInFlatMarkup(flatStructure, headerId, [headerLayout]);

  return { ...prev, header: { id: headerId, components: [headerLayout] } };
};
