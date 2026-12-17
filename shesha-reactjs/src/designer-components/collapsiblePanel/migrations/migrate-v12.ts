import { SettingsMigrationContext } from "@/interfaces";
import { replaceWithTitleHeader } from "@/designer-components/headerTitle/layout";
import { getHeaderTitleContent } from "@/designer-components/headerTitle/utils";
import { isDefined } from "@/utils/nullables";
import { ICollapsiblePanelComponentProps } from "../interfaces";

export const PANEL_TITLE_NAME = "panelLabel";

// A new panel gets just its title in the header, instead of migrateV9toV10's header layout.
export const migrateV11toV12 = (prev: ICollapsiblePanelComponentProps, context: SettingsMigrationContext): ICollapsiblePanelComponentProps => {
  if (context.isNew !== true || !isDefined(prev.header)) return prev;
  return { ...prev, header: replaceWithTitleHeader(context.flatStructure, prev.header.id, PANEL_TITLE_NAME, getHeaderTitleContent(prev.label)) };
};
