import { UserOutlined } from '@ant-design/icons';
import { RoleAppointmentEditorComponentDefinition } from './interfaces';
import { getSettings } from './settingsForm';
import { RoleAppointmentEditor } from './editor';
import { isValidGuid } from '@/components/formDesigner/components/utils';
import { useForm } from '@/providers';
import { Alert, Form } from 'antd';

const ROLE_ID_NOT_PROVIDED = 'Role Id is not provided or incorrect.';

export const RoleAppointmentEditorComponent: RoleAppointmentEditorComponentDefinition = {
  allowInherit: true,
  type: 'role-appointment-params-editor',
  isInput: true,
  isOutput: true,
  name: 'Role Appointment Params Editor',
  icon: <UserOutlined />,
  Factory: ({ model }) => {
    const form = useForm();
    const isInDesigner = form.formMode === 'designer';
    return isValidGuid(model.roleId)
      ? (
        <Form.Item name={model.propertyName ?? ""} labelCol={{ span: 0 }} wrapperCol={{ span: 24 }} noStyle>
          <RoleAppointmentEditor
            roleId={model.roleId}
            readOnly={model.readOnly}
          />
        </Form.Item>
      )
      : isInDesigner
        ? <Alert title={ROLE_ID_NOT_PROVIDED} />
        : null;
  },

  validateModel: (model, addModelError) => {
    if (!isValidGuid(model.roleId))
      addModelError('roleId', ROLE_ID_NOT_PROVIDED);
  },
  settingsFormMarkup: getSettings,
  initModel: (model) => ({
    ...model,
  }),
};
