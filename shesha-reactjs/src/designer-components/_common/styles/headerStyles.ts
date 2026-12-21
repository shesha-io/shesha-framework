import { IStyleValue } from '@/providers/form/models';
import { GROUP_HEADER_STYLES_KEY, IThemeGroupStyle } from '@/providers/theme/contexts';
import { isDefined } from '@/utils/nullables';
import { deepCopyViaJson, deepMergeSkipUndefinedFunc, deepMergeValues } from '@/utils/object';
import { withoutEmptyBackgrounds } from '@/utils/style';

// Margin and shadow stay on the component: on the header they would offset it and double the shadow.
export const getHeaderStyleFromBody = (groupStyle: IStyleValue): IStyleValue => {
  const { border, background, stylingBoxJson } = groupStyle;
  const padding = isDefined(stylingBoxJson)
    ? {
      _type: 'styleBox' as const,
      paddingTop: stylingBoxJson.paddingTop,
      paddingRight: stylingBoxJson.paddingRight,
      paddingBottom: stylingBoxJson.paddingBottom,
      paddingLeft: stylingBoxJson.paddingLeft,
    }
    : undefined;
  return {
    ...(isDefined(border) ? { border } : {}),
    ...(isDefined(background) ? { background } : {}),
    ...(isDefined(padding) ? { stylingBoxJson: padding } : {}),
  };
};

export const getHeaderGroupStyle = (groupStyle: IThemeGroupStyle): IStyleValue => {
  const fromBody = getHeaderStyleFromBody(groupStyle);
  const overrides = withoutEmptyBackgrounds(groupStyle[GROUP_HEADER_STYLES_KEY]);
  // deepMergeValues mutates its target, whose nested values are the theme's own objects.
  return isDefined(overrides) ? deepMergeValues(deepCopyViaJson(fromBody), overrides, deepMergeSkipUndefinedFunc) : fromBody;
};
