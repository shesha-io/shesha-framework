import { IButtonSettingsInputProps } from '@/designer-components/settingsInput/interfaces';
import { FCUnwrapped } from '@/providers/form/models';
import { useStyles } from '../styles';
import Icon from '@/components/icon/Icon';
import { Button } from 'antd';

import { undefinedIfEmpty } from '@/utils/nullables';

export const ButtonWrapper: FCUnwrapped<IButtonSettingsInputProps> = (props) => {
  const { styles } = useStyles();
  const { value, readOnly, size, icon, iconAlt, tooltip, tooltipAlt, onChange } = props;
  return (
    <Button
      icon={!Boolean(value) ? <Icon icon={icon} hint={tooltip} className={styles.icon} /> : <Icon icon={iconAlt ?? (icon)} hint={undefinedIfEmpty(tooltipAlt) ?? (tooltip)} className={styles.icon} />}
      onClick={() => onChange?.(!Boolean(value))}
      disabled={readOnly ?? false}

      style={{ maxWidth: "100%" }}
      type={value === true ? 'primary' : 'default'}
      size={size}
    />
  );
};
