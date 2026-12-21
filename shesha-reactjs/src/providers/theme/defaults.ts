import type { IFontValue } from '@/designer-components/_settings/utils/font/interfaces';
import { DEFAULT_FONT_TYPE, definedFontParts } from '@/designer-components/_settings/utils/font/utils';
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';
import { deepMergeSkipUndefinedFunc, deepMergeValues } from '@/utils/object';
import type { IConfigurableTheme, IThemeGroupStyle, ThemeComponentGroup } from './contexts';

/** Label font a theme starts with; its default type follows the application font through the theme CSS variable. */
export const DEFAULT_LABEL_FONT: IFontValue = { size: 14, weight: '500', type: DEFAULT_FONT_TYPE, color: '#000' };

/** Input Components font a theme starts with; parts the theme saved win over these. */
export const DEFAULT_INPUT_FONT: IFontValue = { size: 14, weight: '400', type: DEFAULT_FONT_TYPE, color: '#000' };

/** The parts of `font` that are set, over the parts of `under` that are set. */
const fontOver = (under: IFontValue | undefined, font: IFontValue | undefined): IFontValue =>
  ({ ...definedFontParts(under), ...definedFontParts(font) });

/**
 * Moves fonts saved by earlier versions into their layers: the application font type (`fontFamily`)
 * into the base `font.type`, and the top-level `labelFont` into the Input Components group. A value
 * already in the new place wins. The legacy keys are dropped, so the theme is saved in the new shape.
 * Earlier versions saved the label and input font defaults with the theme; those parts are dropped.
 */
/** Whether the theme still holds fonts in the shape saved by earlier versions (see {@link upgradeLegacyThemeFonts}). */
// The backend sends both as null on every theme, so only a value counts.
export const hasLegacyThemeFonts = (theme: IConfigurableTheme | undefined): boolean =>
  isDefined(theme) && (!isNullOrWhiteSpace(theme.fontFamily) || isDefined(theme.labelFont));

export const upgradeLegacyThemeFonts = (theme: IConfigurableTheme): IConfigurableTheme => {
  const { fontFamily, labelFont, ...rest } = theme;
  if (isNullOrWhiteSpace(fontFamily) && !isDefined(labelFont)) return rest;

  const result: IConfigurableTheme = { ...rest };
  if (!isNullOrWhiteSpace(fontFamily) && isNullOrWhiteSpace(theme.font?.type))
    result.font = { ...theme.font, type: fontFamily };

  if (isDefined(labelFont)) {
    const { labelFont: groupLabelFont, font: groupFont, ...inputGroup } = theme.componentGroups?.input ?? {};
    const ownLabelFont = definedFontParts(deepMergeValues({ ...labelFont }, groupLabelFont ?? {}, deepMergeSkipUndefinedFunc), DEFAULT_LABEL_FONT);
    const ownFont = definedFontParts(groupFont, DEFAULT_INPUT_FONT);
    result.componentGroups = {
      ...theme.componentGroups,
      input: { ...inputGroup, ...(ownLabelFont ? { labelFont: ownLabelFont } : {}), ...(ownFont ? { font: ownFont } : {}) },
    };
  }
  return result;
};

/** Upgrades fonts saved by earlier versions (see {@link upgradeLegacyThemeFonts}). Font defaults are not stored. */
export const applyThemeDefaults = (theme: IConfigurableTheme): IConfigurableTheme => upgradeLegacyThemeFonts(theme);

/** A theme component group's style as its components inherit it, the Input Components font over its defaults. */
export const getThemeGroupStyle = (theme: IConfigurableTheme | undefined, group: ThemeComponentGroup): IThemeGroupStyle | undefined => {
  const groupStyle = theme?.componentGroups?.[group];
  if (group !== 'input') return groupStyle;
  return { ...groupStyle, font: fontOver(DEFAULT_INPUT_FONT, groupStyle?.font) };
};

/** Font of form item labels: the Input Components label font over the label defaults. */
export const getEffectiveLabelFont = (theme: IConfigurableTheme | undefined): IFontValue =>
  fontOver(DEFAULT_LABEL_FONT, theme?.componentGroups?.input?.labelFont);
