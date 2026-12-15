import { FormLayout } from 'antd/lib/form/Form';
import { SettingsFormMarkupFactory } from '@/interfaces';

export const getSettings: SettingsFormMarkupFactory = ({ fbf }) => ({
  components: fbf('root')
    .addSettingsInput({ inputType: 'textField', propertyName: 'componentName', label: 'Component Name', size: 'small', validate: { required: true }, jsSetting: false })
    .addSettingsInput({ inputType: 'textArea', propertyName: 'content', label: 'Title', size: 'small', jsSetting: true,
      description: 'The font is set in the Header Style of the card or panel.' })
    .toJson(),
  formSettings: { colon: false, layout: 'vertical' as FormLayout, labelCol: { span: 24 }, wrapperCol: { span: 24 } },
});
