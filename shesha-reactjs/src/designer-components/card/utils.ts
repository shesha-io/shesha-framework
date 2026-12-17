import { IStyleValue } from "@/providers/form/models";
import { IFontValue } from "@/designer-components/_settings/utils/font/interfaces";
import { BorderStyle } from "@/designer-components/_settings/utils/border/interfaces";
import { DEFAULT_FONT_TYPE } from '@/designer-components/_settings/utils/font/utils';

export const defaultStyles = (): IStyleValue => {
  return {
    border: { hideBorder: false, radiusType: 'all', borderType: 'all', border: { all: { width: '1px', style: 'solid', color: '#d9d9d9' } }, radius: { all: 8 } },
    dimensions: { width: 'auto', height: 'fit-content', minHeight: '0px', maxHeight: 'auto', minWidth: '0px', maxWidth: 'auto' },
    background: {
      type: 'color',
      color: '#fff',
      repeat: 'no-repeat',
      size: 'cover',
      position: 'center',
      gradient: { direction: 'to right', colors: [] },
      url: '',
    },
    shadow: { offsetX: 0, offsetY: 0, color: '#000', blurRadius: 0, spreadRadius: 0 },
    stylingBoxJson: { _type: 'styleBox', paddingLeft: '0', paddingBottom: '0', paddingTop: '0', paddingRight: '0', marginLeft: '0', marginBottom: '5', marginTop: '0', marginRight: '0' },
  };
};

const headerDivider = (): BorderStyle => ({ width: '1px', style: 'solid', color: '#f0f0f0' });

const legacyHeadingFont = (): IFontValue => ({ type: DEFAULT_FONT_TYPE, size: 16, weight: '600', color: 'rgba(0, 0, 0, 0.88)', align: 'left' });

export const defaultHeaderStyles = (): IStyleValue => ({
  font: legacyHeadingFont(),
  dimensions: { height: 'auto', minHeight: '56px', maxHeight: 'auto' },
  // Only the bottom side is drawn; as an all-sides value, a theme header border replaces it.
  border: { borderType: 'all', radiusType: 'all', border: { all: headerDivider() } },
  stylingBoxJson: { _type: 'styleBox', paddingLeft: '24', paddingRight: '24', paddingTop: '0', paddingBottom: '0' },
});

// Pinned on cards created before the header was configurable, so they keep antd's look whatever the theme says.
export const legacyHeaderStyles = (): IStyleValue => {
  const defaults = defaultHeaderStyles();
  return {
    ...defaults,
    border: { borderType: 'custom', radiusType: 'all', border: { bottom: headerDivider() }, hideBorder: false },
    background: { type: 'color', color: 'transparent' },
  };
};
