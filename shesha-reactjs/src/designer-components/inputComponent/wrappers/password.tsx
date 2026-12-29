import { IPasswordSettingsInputProps } from '@/designer-components/settingsInput/interfaces';
import { Input } from 'antd';
import { FCUnwrapped } from '@/providers/form/models';

import { isNotNullOrWhiteSpace } from '@/utils/nullables';

const { Password } = Input;

export const PasswordWrapper: FCUnwrapped<IPasswordSettingsInputProps> = (props) => {
  const { value, onChange, readOnly = false, size, variant } = props;
  return (
    <Password
      value={value}
      onChange={(event) => {
        onChange?.(event.target.value);
      }}
      readOnly={readOnly}
      size={size}
      {...(isNotNullOrWhiteSpace(variant) ? { variant } : {})}
    />
  );
};
