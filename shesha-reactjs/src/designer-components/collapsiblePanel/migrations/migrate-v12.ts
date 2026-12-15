import { SettingsMigrationContext } from "@/interfaces";
import { replaceWithTitleHeader } from "@/designer-components/headerTitle/layout";
import { isDefined } from "@/utils/nullables";
import { ICollapsiblePanelComponentProps } from "../interfaces";

export const PANEL_TITLE_NAME = "panelLabel";

// A new panel gets just its title in the header, instead of migrateV9toV10's header layout.
export const migrateV11toV12 = (prev: ICollapsiblePanelComponentProps, context: SettingsMigrationContext): ICollapsiblePanelComponentProps => {
  if (context.isNew !== true || !isDefined(prev.header)) return prev;
  const title = typeof prev.label === 'string' ? prev.label : '';
  return { ...prev, header: replaceWithTitleHeader(context.flatStructure, prev.header.id, PANEL_TITLE_NAME, title) };
};
