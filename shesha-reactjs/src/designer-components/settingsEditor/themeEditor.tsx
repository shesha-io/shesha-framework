import { useSettingsEditorOrUndefined } from '@/components/settingsEditor/provider';
import { FRONTEND_DEFAULT_APP_KEY, ISettingIdentifier } from '@/components/settingsEditor/provider/models';
import { ConfigurableThemeContent } from '@/generic-pages/settings/dynamic-theme/content';
import { useEffectOnce } from '@/hooks/useEffectOnce';
import { FormMarkup, IToolboxComponent } from '@/interfaces';
import { useShaFormDataUpdate, useShaFormInstance } from '@/providers/form/providers/shaFormProvider';

import { useSheshaApplication } from '@/providers/sheshaApplication';
import { IConfigurableTheme, useTheme } from '@/providers/theme';
import { applyThemeDefaults, hasLegacyThemeFonts } from '@/providers/theme/defaults';
import { EditOutlined } from '@ant-design/icons';
import { useEffect, useMemo, useRef } from 'react';
import settingsFormJson from './settingsForm.json';

import { isDefined } from '@/utils/nullables';

const settingsForm = settingsFormJson as FormMarkup;

const EMPTY_THEME: IConfigurableTheme = {};

const ThemeEditorComponent: IToolboxComponent = {
  type: 'themeEditor',
  name: 'Theme editor',
  icon: <EditOutlined />,
  isInput: true,
  isOutput: true,
  Factory: () => {
    useShaFormDataUpdate();

    const { applicationKey = null } = useSheshaApplication();
    const settingsEditor = useSettingsEditorOrUndefined();
    const { theme, changeTheme, resetToApplicationTheme } = useTheme();
    const form = useShaFormInstance();
    const initialValues = useRef<IConfigurableTheme | undefined>(theme);
    const localTheme = useRef<IConfigurableTheme | undefined>(undefined);

    useEffectOnce(() => {
      if (!isDefined(settingsEditor))
        return;
      const { selectedApplication = null, settingSelection, setEditor, saveSettingValue } = settingsEditor;

      setEditor({
        save: () => {
          if (!isDefined(localTheme.current))
            throw new Error('Theme is not defined');
          if (!isDefined(settingSelection?.setting))
            throw new Error('Setting is not defined');

          changeTheme(localTheme.current, applicationKey === (selectedApplication?.appKey ?? FRONTEND_DEFAULT_APP_KEY));
          const settingId: ISettingIdentifier = {
            name: settingSelection.setting.name,
            module: settingSelection.setting.module,
            appKey: selectedApplication?.appKey,
          };

          return saveSettingValue(settingId, localTheme.current)
            .then(() => {
              initialValues.current = localTheme.current;
            })
            .catch((error) => {
              throw error;
            });
        },
        cancel() {
          if (isDefined(initialValues.current))
            changeTheme(initialValues.current);
        },
      });
      initialValues.current = form.formData;
      // when form is closing restore the latest form initial values
      return () => {
        resetToApplicationTheme();
      };
    });

    // The saved theme with legacy fonts upgraded, so it is saved in the new shape.
    const themeValue = useMemo(() => applyThemeDefaults(form.formData ?? EMPTY_THEME), [form.formData]);

    // Edits are merged into the form data, so legacy font keys left there would be saved again and, once the
    // new value is cleared, read back over it. Replace the form data with the upgraded theme before editing.
    useEffect(() => {
      if (hasLegacyThemeFonts(form.formData)) form.setFormData({ values: themeValue, mergeValues: false });
    }, [form, themeValue]);

    useEffect(() => {
      if (isDefined(form.formData)) {
        changeTheme(themeValue);
        localTheme.current = themeValue;
      }
    }, [changeTheme, form.formData, themeValue]);

    const onChangeInternal = (changedValue: IConfigurableTheme): void => {
      form.setFormData({ values: changedValue, mergeValues: true });
    };

    return (
      <ConfigurableThemeContent value={themeValue} onChange={onChangeInternal} readOnly={settingsEditor?.editorMode === 'readonly'} />
    );
  },
  settingsFormMarkup: settingsForm,

};

export default ThemeEditorComponent;
