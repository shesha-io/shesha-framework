import { ITextFieldSettingsInputProps } from '@/designer-components/settingsInput/interfaces';
import { useMemo } from 'react';
import Icon from '@/components/icon/Icon';
import { useStyles } from '../styles';
import { Input } from 'antd';
import { FCUnwrapped } from '@/providers/form/models';
import { isDefined, isNotNullOrWhiteSpace, isNullOrWhiteSpace } from '@/utils/nullables';

export const TextFieldWrapper: FCUnwrapped<ITextFieldSettingsInputProps> = (props) => {
  const { className, value, readOnly, size, variant, placeholder, icon, textType, tooltip, label, width, onChange, regExp } = props;
  const { styles } = useStyles();

  const regExpObj = useMemo(() => {
    if (isNotNullOrWhiteSpace(regExp)) {
      try {
        return new RegExp(regExp, 'g');
      } catch (error) {
        console.warn(`Invalid regExp pattern for '${props.propertyName}':`, regExp, error);
        return null;
      }
    }
    return null;
  }, [props.propertyName, regExp]);

  const suffix = useMemo(() => {
    return isDefined(icon) &&
      <Icon icon={icon} hint={isDefined(tooltip) ? tooltip : (typeof label === 'string' ? label : undefined)} className={styles.icon} />;
  }, [icon, tooltip, label, styles.icon]);

  return (
    <Input
      size={size}
      onChange={(e) => {
        if (!isDefined(onChange))
          return;

        const inputValue: string | undefined = e.target.value;
        const isEmpty = isNullOrWhiteSpace(inputValue);
        const isRegExpMatch = isDefined(regExpObj) ? (Boolean(inputValue.match(regExpObj))) : regExpObj;
        if ((!isEmpty && isRegExpMatch === true) || !isDefined(regExpObj) || isEmpty) {
          onChange(inputValue);
        } else {
          // Workaround because if the value is undefined, input component leave the inputed value
          // Rendering of the component is not called
          // And there is a discrepancy - the value is undefined, but the some text is displayed in the component
          if (Boolean(regExpObj) && value === undefined && typeof onChange === 'function') {
            onChange('');
          }
        }
      }}
      readOnly={readOnly}
      {...(isNotNullOrWhiteSpace(variant) ? { variant } : {})}
      placeholder={placeholder}
      style={{ width: width ?? "100%" }}
      suffix={suffix}
      value={value as string}
      {...(isNotNullOrWhiteSpace(textType) ? { type: textType } : {})}
      className={className}
    />
  );
};
