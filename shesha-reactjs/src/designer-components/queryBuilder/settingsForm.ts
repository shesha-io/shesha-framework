import { nanoid } from '@/utils/uuid';
import { FormLayout } from 'antd/es/form/Form';
import { SettingsFormMarkupFactory } from '@/interfaces';

const valueFormatOptions = [
  { value: 'string', label: 'string' },
  { value: 'object', label: 'object' },
];

export const getSettings: SettingsFormMarkupFactory = ({ fbf }) => {
  const commonTabId = nanoid();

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
                .addSettingsInput({ inputType: 'entityTypeAutocomplete', propertyName: 'modelType', label: 'Entity Type', labelAlign: 'right', jsSetting: true })
                .addSettingsInput({ inputType: 'dropdown', propertyName: 'valueFormat', label: 'Value Format', size: 'small', jsSetting: true, dropdownOptions: valueFormatOptions })
                .addSettingsInput({ inputType: 'textArea', propertyName: 'fieldsUnavailableHint', label: 'Fields unavailable hint', tooltip: 'A hint to be displayed when fields are not available. Can be used in pair with `Entity` for cascading components.', jsSetting: true })
                .addSettingsInput({
                  inputType: 'switch', propertyName: 'jsonExpanded', label: 'Json expanded', size: 'small', layout: 'horizontal', jsSetting: true,
                  tooltip: 'If true, the JSON content block is expanded by default',
                }),
              )

              .stdCollapsiblePanel('Validations', (fb) => fb
                .addSettingsInput({ inputType: 'switch', propertyName: 'validate.required', label: 'Required', size: 'small', layout: 'horizontal', jsSetting: true }),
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
