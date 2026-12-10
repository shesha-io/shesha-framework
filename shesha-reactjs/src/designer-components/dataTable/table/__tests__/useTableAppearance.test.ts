import { renderHook } from '@testing-library/react';
import { CSSProperties } from 'react';
import { IFormComponentStyles } from '@/providers/form/models';
import { ITableComponentProps } from '../models';
import { useTableAppearance } from '../useTableAppearance';

vi.mock('@/providers', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/providers')>(),
  useSheshaApplication: () => ({ backendUrl: '', httpHeaders: {} }),
}));

vi.mock('@/hooks/formComponentHooks', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/hooks/formComponentHooks')>(),
  useFormComponentStyles: () => componentStyles(),
}));

const componentStyles = (fontStyles: CSSProperties = {}): IFormComponentStyles => ({
  stylingBoxAsCSS: {}, dimensionsStyles: {}, borderStyles: {}, fontStyles, backgroundStyles: {}, shadowStyles: {},
  overflowStyles: {}, jsStyle: {}, appearanceStyle: {}, fullStyle: {}, margins: {},
});

const table = (props: Partial<ITableComponentProps> = {}, fontStyles?: CSSProperties): ITableComponentProps => ({
  id: 'table', type: 'datatable', propertyName: 'table', hidden: false, items: [], allStyles: componentStyles(fontStyles), ...props,
});

const appearance = (props: ITableComponentProps): ReturnType<typeof useTableAppearance> =>
  renderHook(() => useTableAppearance(props)).result.current;

describe('useTableAppearance', () => {
  it('takes the header font over the deprecated header settings', () => {
    const result = appearance(table({
      headerFont: { size: 16, weight: '700', color: '#123', align: 'center' },
      headerFontSize: '12px', headerFontWeight: '400', headerTextColor: '#999',
    }));
    expect(result).toMatchObject({ headerFontSize: '16px', headerFontWeight: '700', headerTextColor: '#123', headerTextAlign: 'center' });
  });

  it('falls back to the deprecated header settings when the header font does not set them', () => {
    expect(appearance(table({ headerFontSize: '12px', headerTextColor: '#999' }))).toMatchObject({ headerFontSize: '12px', headerTextColor: '#999' });
  });

  it('resolves the body font from the component styles, with a numeric size in pixels', () => {
    const result = appearance(table({}, { fontSize: 13, fontWeight: 600, color: '#222', textAlign: 'right' }));
    expect(result).toMatchObject({ bodyFontSize: '13px', bodyFontWeight: 600, bodyFontColor: '#222', bodyTextAlign: 'right' });
  });

  it('falls back to the font settings when the component styles set no body font', () => {
    expect(appearance(table({ font: { size: 15, color: '#333' } }))).toMatchObject({ bodyFontSize: '15px', bodyFontColor: '#333' });
  });

  it('takes the shadow settings over the deprecated box shadow', () => {
    const shadow = { offsetX: 1, offsetY: 2, blurRadius: 3, spreadRadius: 0, color: '#000' };
    expect(appearance(table({ shadow, boxShadow: 'none' })).boxShadow).toContain('#000');
    expect(appearance(table({ boxShadow: 'none' })).boxShadow).toBe('none');
  });

  it('builds the row padding from the padding fields', () => {
    expect(appearance(table({ rowPaddingTop: '4', rowPaddingRight: '8', rowPaddingBottom: '4', rowPaddingLeft: '8' })).rowPadding).toBe('4px 8px');
  });

  it('uses a colour background as the table background', () => {
    expect(appearance(table({ background: { type: 'color', color: '#fafafa' } })).backgroundColor).toBe('#fafafa');
  });
});
