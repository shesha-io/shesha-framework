import { SettingsMigrationContext } from "@/interfaces";
import { replaceWithTitleHeader } from "@/designer-components/headerTitle/layout";
import { isDefined } from "@/utils/nullables";
import { ICollapsiblePanelComponentProps } from "../interfaces";

/** Name of the panel's title in its header (see `migrateV9toV10`). */
export const PANEL_TITLE_NAME = "panelLabel";

/** A new panel gets just its title, directly in the header, in place of the header layout `migrateV9toV10` gives it. */
export const migrateV11toV12 = (prev: ICollapsiblePanelComponentProps, context: SettingsMigrationContext): ICollapsiblePanelComponentProps => {
  if (context.isNew !== true || !isDefined(prev.header)) return prev;
  const title = typeof prev.label === 'string' ? prev.label : '';
  return { ...prev, header: replaceWithTitleHeader(context.flatStructure, prev.header.id, PANEL_TITLE_NAME, title) };
};
