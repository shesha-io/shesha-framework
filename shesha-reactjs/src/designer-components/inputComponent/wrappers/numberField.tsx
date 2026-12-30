import { INumberFieldSettingsInputProps } from '@/designer-components/settingsInput/interfaces';
import { FCUnwrapped } from '@/providers/form/models';
import { useStyles } from '../styles';
import Icon from '@/components/icon/Icon';
import { InputNumber, Space } from 'antd';
import { isDefined, isNotNullOrWhiteSpace, undefinedIfEmpty } from '@/utils/nullables';

export const NumberFieldWrapper: FCUnwrapped<INumberFieldSettingsInputProps> = (props) => {
  const { styles } = useStyles();
  const { value, onChange, readOnly = false, size, icon, variant, placeholder, tooltip, label, min, max, step } = props;

  return (
    <Space.Compact style={{ width: "100%" }}>
      <InputNumber
        {...(isDefined(value) ? { value } : {})}
        {...(isDefined(onChange) ? { onChange } : {})}
        readOnly={readOnly}
        placeholder={placeholder}
        {...(isNotNullOrWhiteSpace(variant) ? { variant } : {})}
        size={size}
        style={{ width: "100%" }}
        {...(isDefined(min) ? { min } : {})}
        {...(isDefined(max) ? { max } : {})}
        {...(isDefined(step) ? { step } : {})}
        controls={!Boolean(icon)}
      />
      {Boolean(icon) ? (<Space.Addon><Icon icon={icon} hint={undefinedIfEmpty(tooltip) ?? ((typeof label === 'string' ? label : undefined))} className={styles.icon} /></Space.Addon>) : icon}
    </Space.Compact>
  );
};
