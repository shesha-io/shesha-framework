import { ValidationErrors } from '@/components/validationErrors';
import { Skeleton } from 'antd';
import { FC } from 'react';
import { useAvailableRoleParams } from './apis';
import { RoleAppointmentEditorProps, RoleAppointmentParameterValue, RoleScopeParameterModel } from './interfaces';
import { isNonEmptyArray } from '@/utils/array';
import { ParameterEditor } from './parameterEditor';
import { isDefined } from '@/utils';

export const RoleAppointmentEditor: FC<RoleAppointmentEditorProps> = (props) => {
  const { roleId, readOnly = false, propertyName, value, onChange } = props;

  const { isLoading, data, error } = useAvailableRoleParams(roleId);

  const onParamChange = (newParamValue: RoleAppointmentParameterValue | null, parameter: RoleScopeParameterModel): void => {
    if (!isDefined(onChange))
      return;

    const newValue = { ...value };
    if (isDefined(newParamValue))
      newValue[parameter.bindingName] = newParamValue;
    else
      delete newValue[parameter.bindingName];

    onChange(newValue);
  };

  return (
    <Skeleton loading={isLoading}>
      <ValidationErrors error={error} renderMode="alert" defaultMessage="Failed to load role params. Please try again later" />
      {isNonEmptyArray(data) && (
        <>
          {data.map((parameter) => {
            const paramValue = isDefined(value)
              ? value[parameter.bindingName]
              : undefined;

            return (
              <ParameterEditor
                parameter={parameter}
                readOnly={readOnly}
                key={parameter.id}
                prefix={propertyName}
                value={paramValue}
                onChange={(newValue) => onParamChange(newValue, parameter)}
              />
            );
          })}
        </>
      )}
    </Skeleton>
  );
};
