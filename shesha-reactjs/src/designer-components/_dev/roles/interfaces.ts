import { ComponentDefinition, ConfigurableItemFullName } from '@/interfaces';
import { FormFullName, IConfigurableFormComponent } from '@/providers/form/models';

export type RoleAppointmentParameterValue = {
  is_global: boolean;
  values: string[];
};
type RoleAppointmentEditorValue = Record<string, RoleAppointmentParameterValue>;
export type EditorProps<TValue> = {
  value?: TValue | undefined;
  onChange?: ((value: TValue | null) => void) | undefined;
};
type RoleAppointmentEditorSpecificProps = EditorProps<RoleAppointmentEditorValue> & {
  roleId: string;
};

type IRoleAppointmentEditorComponentProps = RoleAppointmentEditorSpecificProps & IConfigurableFormComponent;

export type RoleAppointmentEditorProps = RoleAppointmentEditorSpecificProps & Pick<IRoleAppointmentEditorComponentProps, 'propertyName' | 'readOnly'>;

export type RoleAppointmentEditorComponentDefinition = ComponentDefinition<"role-appointment-params-editor", IRoleAppointmentEditorComponentProps>;

export type RoleScopeParameterModel = {
  id: string;
  name: string;
  normalizedName: string;
  description: string | null;
  allowGlobalAppointments: boolean;
  entityType: ConfigurableItemFullName;
  editFormId?: FormFullName;
};
