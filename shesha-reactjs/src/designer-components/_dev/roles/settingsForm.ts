import { nanoid } from '@/utils/uuid';
import { FormLayout } from 'antd/es/form/Form';
import { SettingsFormMarkupFactory } from '@/interfaces';

export const getSettings: SettingsFormMarkupFactory = ({ fbf }) => {
  const commonTabId = nanoid();

  return {
    components: fbf()
      .addSearchableTabs({ propertyName: 'settingsTabs', parentId: 'root', label: 'Settings', hideLabel: true, labelAlign: 'right', size: 'small',
        tabs: [
          { key: 'common', title: 'Main', id: commonTabId,
            components: fbf(commonTabId)
              .addContextPropertyAutocomplete({ propertyName: 'propertyName', label: 'Property Name', styledLabel: true, size: 'small', validate: { required: true } })
              // .addSettingsInput({ inputType: 'textField', propertyName: 'componentName', label: 'Component Name', size: 'small' })
              .addSettingsInput({ inputType: 'textField', propertyName: 'roleId', label: 'Role Id', size: 'small', jsSetting: true })
              .addSettingsInput({ inputType: 'textField', propertyName: 'appointmentId', label: 'Role Appointment Id', size: 'small', jsSetting: true })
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
