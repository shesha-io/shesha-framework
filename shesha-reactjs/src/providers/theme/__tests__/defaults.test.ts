import { IConfigurableTheme } from '../contexts';
import { applyThemeDefaults, DEFAULT_INPUT_FONT, DEFAULT_LABEL_FONT, getEffectiveLabelFont, getThemeGroupStyle, hasLegacyThemeFonts, upgradeLegacyThemeFonts } from '../defaults';

describe('applyThemeDefaults', () => {
  it('stores no font defaults', () => {
    expect(applyThemeDefaults({})).toEqual({});
    const saved = { componentGroups: { input: { font: { weight: '700' } }, inline: { font: { size: 12 } } } };
    expect(applyThemeDefaults(saved)).toEqual(saved);
  });

  it('upgrades a legacy theme', () => {
    const theme = applyThemeDefaults({ fontFamily: 'Roboto', labelFont: { size: 16 } });
    expect(theme).toEqual({ font: { type: 'Roboto' }, componentGroups: { input: { labelFont: { size: 16 } } } });
  });
});

describe('getThemeGroupStyle', () => {
  it('resolves the input font from the defaults, then the group font', () => {
    expect(getThemeGroupStyle({}, 'input')?.font).toEqual(DEFAULT_INPUT_FONT);
    expect(getThemeGroupStyle({ componentGroups: { input: { font: { size: 12 } } } }, 'input')?.font).toEqual({ ...DEFAULT_INPUT_FONT, size: 12 });
  });

  it('keeps the default type, which follows the application font, when the theme has one', () => {
    expect(getThemeGroupStyle({ font: { type: 'Roboto' } }, 'input')?.font?.type).toBe(DEFAULT_INPUT_FONT.type);
  });

  it('leaves other groups as they are', () => {
    const theme = { font: { type: 'Roboto' }, componentGroups: { inline: { font: { size: 12 } } } };
    expect(getThemeGroupStyle(theme, 'inline')).toEqual({ font: { size: 12 } });
  });
});

describe('upgradeLegacyThemeFonts', () => {
  it('moves the legacy application font into the base font', () => {
    expect(upgradeLegacyThemeFonts({ fontFamily: 'Roboto' })).toEqual({ font: { type: 'Roboto' } });
  });

  it('keeps a base font type already set over the legacy one', () => {
    expect(upgradeLegacyThemeFonts({ fontFamily: 'Roboto', font: { type: 'Lato', size: 13 } })).toEqual({ font: { type: 'Lato', size: 13 } });
  });

  it('moves the legacy label font into the Input Components group, keeping parts already set there', () => {
    const theme = upgradeLegacyThemeFonts({
      labelFont: { size: 16, weight: '600' },
      componentGroups: { input: { labelFont: { weight: '700' }, font: { size: 12 } } },
    });
    expect(theme.componentGroups?.input).toEqual({ labelFont: { size: 16, weight: '700' }, font: { size: 12 } });
    expect(theme.labelFont).toBeUndefined();
  });

  it('drops the label and input font defaults saved by earlier versions', () => {
    const theme = upgradeLegacyThemeFonts({
      labelFont: { ...DEFAULT_LABEL_FONT, size: 16 },
      componentGroups: { input: { font: { ...DEFAULT_INPUT_FONT }, labelFont: { weight: '500' } } },
    });
    expect(theme.componentGroups?.input).toEqual({ labelFont: { size: 16 } });
  });

  it('leaves a theme without legacy fonts as it is', () => {
    const current = { font: { type: 'Lato' }, layoutBackground: '#fff' };
    expect(upgradeLegacyThemeFonts(current)).toEqual(current);
  });
});

describe('hasLegacyThemeFonts', () => {
  it('detects legacy fonts with a value', () => {
    expect(hasLegacyThemeFonts({ fontFamily: 'Roboto' })).toBe(true);
    expect(hasLegacyThemeFonts({ labelFont: { size: 12 } })).toBe(true);
  });

  it('ignores the empty legacy keys the backend sends with every theme', () => {
    expect(hasLegacyThemeFonts({ fontFamily: null, labelFont: null } as unknown as IConfigurableTheme)).toBe(false);
    expect(hasLegacyThemeFonts({ fontFamily: '' })).toBe(false);
  });

  it('is false for an upgraded theme', () => {
    expect(hasLegacyThemeFonts(undefined)).toBe(false);
    expect(hasLegacyThemeFonts(upgradeLegacyThemeFonts({ fontFamily: 'Roboto', labelFont: { size: 12 } }))).toBe(false);
  });
});

describe('getEffectiveLabelFont', () => {
  it('is the label defaults when the theme sets no label font', () => {
    expect(getEffectiveLabelFont({ font: { type: 'Roboto' } })).toEqual(DEFAULT_LABEL_FONT);
    expect(getEffectiveLabelFont(undefined)).toEqual(DEFAULT_LABEL_FONT);
  });

  it('lays the label font over the label defaults', () => {
    const font = getEffectiveLabelFont({ componentGroups: { input: { labelFont: { size: 16, color: '#222', type: '' } } } });
    expect(font).toEqual({ ...DEFAULT_LABEL_FONT, size: 16, color: '#222' });
  });
});
