import { ConfigurableForm } from '@/components/configurableForm';
import { useEffect, useMemo, FC } from 'react';
import { DataTypes } from '@/interfaces/dataTypes';
import { FormMarkup } from '@/interfaces';
import { ISettingIdentifier, SettingValue } from './provider/models';
import { useSettingsEditor } from './provider';
import { ISettingEditorWithValueProps } from './models';
import { useShaFormRef } from '@/providers/form/providers/shaFormProvider';
import { useFormBuilderFactory } from '@/form-factory/hooks';

import { isDefined, isNotNullOrWhiteSpace } from '@/utils/nullables';

type FormType = { value: SettingValue };

export const GenericSettingEditor: FC<ISettingEditorWithValueProps> = (props) => {
  const { selection, value } = props;
  const { setting: configuration } = selection;
  const formRef = useShaFormRef<FormType>();

  const { setEditor, saveSettingValue, editorMode } = useSettingsEditor();

  const startSave = (): Promise<void> => {
    if (!isDefined(formRef.current))
      return Promise.reject("No form ref");
    return formRef.current.validateFields().then((values) => {
      const settingId: ISettingIdentifier = {
        name: selection.setting.name,
        module: selection.setting.module,
        appKey: selection.app?.appKey,
      };

      return saveSettingValue(settingId, values.value).then();
    });
  };

  const cancel = (): void => {
    formRef.current?.resetFields();
  };

  useEffect(() => {
    setEditor({ save: startSave, cancel });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection]);

  const model = useMemo(() => {
    return { value: value };
  }, [value]);

  const fbf = useFormBuilderFactory();

  const formMarkup: FormMarkup = useMemo(() => {
    const builder = fbf();
    if (isNotNullOrWhiteSpace(configuration.description)) {
      builder.addAlert({
        id: 'descriptionAlert',
        propertyName: 'descriptionAlert',
        text: configuration.description,
        alertType: 'info',
      });
    }
    switch (configuration.dataType) {
      case DataTypes.string: {
        builder.addTextField({
          id: 'value',
          propertyName: 'value',
          label: configuration.label,
          // description: configuration.description
        });
        break;
      }
      case DataTypes.number: {
        builder.addNumberField({
          id: 'value',
          propertyName: 'value',
          label: configuration.label,
          // description: configuration.description
        });
        break;
      }
      case DataTypes.boolean: {
        builder.addCheckbox({
          id: 'value',
          propertyName: 'value',
          label: configuration.label,
          // description: configuration.description
        });
        break;
      }
    }
    return builder.toJson();
  }, [configuration.dataType, configuration.description, configuration.label, fbf]);

  return (
    <ConfigurableForm<FormType>
      mode={editorMode ?? "readonly"}
      shaFormRef={formRef}
      markup={formMarkup}
      initialValues={model}
      isSettingsForm
    />
  );
};
