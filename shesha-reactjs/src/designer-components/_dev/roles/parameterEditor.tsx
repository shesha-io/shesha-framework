import { ConfigurableForm } from '@/components/configurableForm';
import { useFormBuilderFactory } from '@/form-factory/hooks';
import { FC, useMemo } from 'react';
import { EditorProps, RoleAppointmentParameterValue, RoleScopeParameterModel } from './interfaces';
import { useForm } from '@/providers';
import { isDefined } from '@/utils';

export type IParameterEditorProps = EditorProps<RoleAppointmentParameterValue> & {
  prefix: string | undefined;
  readOnly: boolean;
  parameter: RoleScopeParameterModel;
};

export const ParameterEditor: FC<IParameterEditorProps> = ({ parameter, readOnly, value, onChange }) => {
  const { formSettings } = useForm();
  const fbf = useFormBuilderFactory();
  const formMarkup = useMemo(() => {
    const builder = fbf();
    if (parameter.allowGlobalAppointments)
      builder.addSwitch({
        propertyName: `is_global`,
        label: "Is Global",
      });
    builder.addAutocomplete({
      label: parameter.name,
      description: parameter.description ?? undefined,
      propertyName: `values`,
      mode: 'multiple',
      dataSourceType: 'entitiesList',
      entityType: parameter.entityType,
      valueFormat: 'simple',
      visibleJs: "return !data.is_global;",
    });
    return builder.toJson();
  }, [fbf, parameter.allowGlobalAppointments, parameter.description, parameter.entityType, parameter.name]);
  const initialValues = useMemo(() => {
    return {
      values: value?.values ?? [],
      is_global: value?.is_global ?? false,
    };
  }, [value?.is_global, value?.values]);

  return (
    <ConfigurableForm
      formComponent={false}
      {...(isDefined(formSettings) ? { layout: formSettings.layout, labelCol: formSettings.labelCol, wrapperCol: formSettings.wrapperCol } : {})}
      mode={readOnly ? 'readonly' : 'edit'}
      markup={formMarkup}
      initialValues={initialValues}
      onValuesChange={(_, values) => {
        onChange?.(values);
      }}
    />
  );
};
