import { DefaultModelInstance } from '@/designer-components/_settings/defaultModelProvider/defaultModelInstance';
import { getHeaderStyleFromBody } from '@/designer-components/_common/styles/headerStyles';
import { IStyleValue } from '@/providers/form/models';
import { IConfigurableTheme } from '@/providers/theme/contexts';
import { applyHeaderDefaultsChange, mergeHeaderFormData } from '../groupHeaderSettingsPanel';

const body: IStyleValue = {
  border: { borderType: 'all', border: { all: { width: 1, style: 'solid', color: '#ccc' } } },
  background: { type: 'color', color: '#fff' },
};
const theme: IConfigurableTheme = {
  componentGroups: { layout: { ...body, headerStyles: { font: { color: '#111' } } } },
};

/** The panel's default model: the saved overrides over what the header inherits from the body. */
const headerModel = (): DefaultModelInstance<IStyleValue> => {
  const instance = new DefaultModelInstance<IStyleValue>(() => undefined);
  instance.setDefaultModel('Body defaults', getHeaderStyleFromBody(body));
  instance.setModel(theme.componentGroups?.layout?.headerStyles);
  return instance;
};

describe('Header Defaults saving', () => {
  it('saves only the overrides when a value changes, not the values inherited from the body', () => {
    const model = headerModel();
    model.setModel(mergeHeaderFormData(model.getModel(), { values: { font: { size: 18 } }, mergeValues: true }));
    const saved = applyHeaderDefaultsChange(theme, 'layout', model.getModel());
    expect(saved.componentGroups?.layout?.headerStyles).toEqual({ font: { color: '#111', size: 18 } });
    expect(saved.componentGroups?.layout).toMatchObject(body);
  });

  it('drops a value reset back to the body', () => {
    const model = headerModel();
    model.setModel(mergeHeaderFormData(model.getModel(), { values: { font: { color: undefined } }, mergeValues: true }));
    expect(applyHeaderDefaultsChange(theme, 'layout', model.getModel()).componentGroups?.layout?.headerStyles).toEqual({ font: {} });
  });

  it('keeps the other groups', () => {
    const withInline: IConfigurableTheme = { componentGroups: { ...theme.componentGroups, inline: { font: { size: 12 } } } };
    expect(applyHeaderDefaultsChange(withInline, 'layout', {}).componentGroups?.inline).toEqual({ font: { size: 12 } });
  });
});
