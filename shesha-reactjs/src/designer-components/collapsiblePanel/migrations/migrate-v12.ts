import { SettingsMigrationContext } from "@/interfaces";
import { IFontValue } from "@/designer-components/_settings/utils/font/interfaces";
import { findTextHeaderTitle, replaceTextHeaderTitle } from "@/designer-components/headerTitle/utils";
import { IConfigurableFormComponent, IStyleValue } from "@/providers/form/models";
import { isDefined } from "@/utils/nullables";
import { ICollapsiblePanelComponentProps } from "../interfaces";
import { PANEL_TITLE_NAME } from "./migrate-v10";

const DEVICES = ['desktop', 'tablet', 'mobile'] as const;

type PanelDeviceStyles = IStyleValue & { headerStyles?: IStyleValue | undefined };

const definedFontParts = (font: IFontValue | undefined): IFontValue | undefined => {
  if (!isDefined(font)) return undefined;
  const parts = Object.fromEntries(Object.entries(font).filter(([, value]) => isDefined(value) && value !== '')) as IFontValue;
  return Object.keys(parts).length > 0 ? parts : undefined;
};

const keepTitleFont = (prev: ICollapsiblePanelComponentProps, title: IConfigurableFormComponent): ICollapsiblePanelComponentProps => {
  const result: ICollapsiblePanelComponentProps = { ...prev };
  DEVICES.forEach((device) => {
    const titleFont = definedFontParts(title[device]?.font);
    if (!isDefined(titleFont)) return;
    const styles: PanelDeviceStyles = prev[device] ?? {};
    const withFont: PanelDeviceStyles = { ...styles, headerStyles: { ...styles.headerStyles, font: { ...styles.headerStyles?.font, ...titleFont } } };
    result[device] = withFont;
  });
  return result;
};

// The header title takes its font from the header, so the old Text title's font moves there.
export const migrateV11toV12 = (prev: ICollapsiblePanelComponentProps, context: SettingsMigrationContext): ICollapsiblePanelComponentProps => {
  const title = findTextHeaderTitle(prev.header, context.flatStructure, PANEL_TITLE_NAME);
  const withTitleFont = isDefined(title) ? keepTitleFont(prev, title) : prev;
  return { ...withTitleFont, header: replaceTextHeaderTitle(prev.header, context.flatStructure, PANEL_TITLE_NAME) };
};
