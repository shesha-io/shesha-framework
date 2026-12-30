import { Radio } from 'antd';
import { FC } from 'react';
import * as React from 'react';
import Icon from '../icon/Icon';
import { SizeType } from 'antd/lib/config-provider/SizeContext';

import { isDefined, isNotNullOrWhiteSpace } from '@/utils/nullables';

export interface IIconRadioGroupValueDefinition {
  value: unknown;
  icon: string | React.ReactNode;
  hint?: string | undefined;
  style?: React.CSSProperties | undefined;
}

interface IIconRadioGroupProps {
  value?: unknown | undefined;
  readOnly?: boolean | undefined;
  onChange?: ((value: boolean | undefined) => void) | undefined;
  size?: SizeType | undefined;
  className?: string | undefined;
  valueDefinitions: IIconRadioGroupValueDefinition[];
}

const IconRadioGroup: FC<IIconRadioGroupProps> = (props) => {
  return (
    <Radio.Group
      buttonStyle="solid"
      value={props.value}
      onChange={(e) => props.onChange?.(e.target.value as boolean | undefined)}
      size={props.size}
      disabled={props.readOnly ?? false}
      {...(isNotNullOrWhiteSpace(props.className) ? { className: props.className } : {})}
    >
      {props.valueDefinitions.map((v) => {
        return (
          <Radio.Button
            key={String(v.value)}
            value={v.value}
            {...(isDefined(v.style) ? { style: v.style } : {})}
          >
            <Icon icon={v.icon} hint={v.hint} />
          </Radio.Button>
        );
      })}
    </Radio.Group>
  );
};

export default IconRadioGroup;
