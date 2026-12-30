import { FC } from 'react';
import FormItem, { FormItemProps } from 'antd/lib/form/FormItem';
import { isDefined } from '@/utils';

export interface IBasicDisplayFormItemProps extends FormItemProps {
  notProvidedText?: string;
}

const BasicDisplayFormItem: FC<IBasicDisplayFormItemProps> = ({ children, notProvidedText = '', ...rest }) => {
  return (
    <FormItem className="display-form-item" {...rest}>
      {isDefined(children) ? children : (notProvidedText)}
    </FormItem>
  );
};

export default BasicDisplayFormItem;
