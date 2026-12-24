import { nanoid } from '@/utils/uuid';
import { FormLayout } from 'antd/es/form/Form';
import { SettingsFormMarkupFactory } from '@/interfaces';

const modeOptions = [
  { value: 'single', label: 'Single' },
  { value: 'multiple', label: 'Multiple' },
];

export const getSettings: SettingsFormMarkupFactory = ({ fbf }) => {
  const commonTabId = nanoid();

  const entityTypeModelType = { _code: 'return getSettingValue(data?.entityType);', _mode: 'code' as const };

  return {
    components: fbf()
      .addSearchableTabs({ propertyName: 'settingsTabs', parentId: 'root', label: 'Settings', hideLabel: true, labelAlign: 'right', size: 'small',
        tabs: [
          { key: 'common', title: 'Main', id: commonTabId,
            components: fbf(commonTabId)
              .addContextPropertyAutocomplete({ propertyName: 'propertyName', label: 'Property Name', styledLabel: true, size: 'small', validate: { required: true } })
              .addLabelConfigurator({ propertyName: 'hideLabel', label: 'Label', hideLabel: true })
              .addSettingsInputRow({ inputs: [{ type: 'textArea', propertyName: 'description', label: 'Tooltip', jsSetting: true }] })
              .stdVisibleEditableInputs('full')

              .stdCollapsiblePanel('Data', (fb) => fb
                .addSettingsInput({ inputType: 'entityTypeAutocomplete', propertyName: 'entityType', label: 'Entity Type', labelAlign: 'right', jsSetting: true })
                .addSettingsInput({
                  inputType: 'queryBuilder', propertyName: 'filter', label: 'Entity Filter', isDynamic: true, validate: {},
                  modelType: entityTypeModelType,
                  fieldsUnavailableHint: 'Please select `Entity Type` to be able to configure this filter.',
                })
                .addSettingsInput({ inputType: 'dropdown', propertyName: 'mode', label: 'Selection Mode', size: 'small', jsSetting: true, dropdownOptions: modeOptions }),
              )

              .stdCollapsiblePanel('Validations', (fb) => fb
                .addSettingsInput({ inputType: 'switch', propertyName: 'validate.required', label: 'Required', size: 'small', layout: 'horizontal', jsSetting: true })
                .addSettingsInputRow({
                  inputs: [
                    { type: 'textField', propertyName: 'validate.message', label: 'Message', size: 'small', jsSetting: true },
                    { type: 'codeEditor', propertyName: 'validate.validator', label: 'Custom Validator', labelAlign: 'right', tooltip: 'Call callback("message") to fail, or return nothing to pass. Async checks must return a Promise (reject to fail); a later callback is not awaited.' },
                  ],
                }),
              )
              .toJson(),
          },
        ],
      }).toJson(),
    formSettings: {
      isSettingsForm: true,
      colon: false,
      layout: 'vertical' as FormLayout,
      labelCol: { span: 24 },
      wrapperCol: { span: 24 },
    },
  };
};
