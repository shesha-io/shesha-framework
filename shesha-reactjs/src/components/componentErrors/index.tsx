import { IModelValidation, ISheshaErrorTypes } from '@/utils/errors';
import { FC } from 'react';
import { ErrorIconPopover } from './errorIconPopover';

import { isDefined, isNotNullOrWhiteSpace } from '@/utils/nullables';

interface IComponentErrorProps {
  errors?: IModelValidation | undefined;
  type?: ISheshaErrorTypes | undefined;
  message?: string | undefined;
}

const ComponentError: FC<IComponentErrorProps> = ({
  errors,
  type = 'warning',
  message,
}) => {
  // Show error icon if there are validation errors
  if (isDefined(errors)) {
    return (
      <ErrorIconPopover
        mode="validation"
        validationResult={errors}
        type={type}
        position="top-right"
      />
    );
  }

  // Show error icon if there's an error message
  if (isNotNullOrWhiteSpace(message)) {
    return (
      <ErrorIconPopover
        mode="message"
        message={message}
        type={type}
        position="top-right"
      />
    );
  }

  // No errors or message - return null
  return null;
};

export default ComponentError;
