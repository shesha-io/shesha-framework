import { Button, Popconfirm, Popover } from 'antd';
import { FC } from 'react';
import * as React from 'react';
import { IErrorInfo } from '@/interfaces/errorInfo';
import { ButtonShape, ButtonType } from 'antd/es/button/buttonHelpers';

import { isDefined, isNotNullOrWhiteSpace } from '@/utils/nullables';

export interface IActionButtonProps {
  type?: ButtonType | undefined;
  shape?: ButtonShape | undefined;
  title: string;
  icon?: React.ReactNode | undefined;
  executer: () => void;
  confirmationText?: string | undefined;
  isVisible: boolean;
  loading?: boolean | undefined;
  error?: IErrorInfo | undefined;
}

const ActionButton: FC<IActionButtonProps> = ({
  icon,
  title,
  executer,
  confirmationText,
  loading,
  error,
  type = 'link',
  shape = 'circle',
}) => {
  const mustConfirm = isNotNullOrWhiteSpace(confirmationText);
  const button = (
    <Button
      type={type}
      shape={shape}
      icon={icon}
      onClick={mustConfirm
        ? undefined
        : (e) => {
          e.stopPropagation();
          executer();
        }}
      title={title}
      loading={loading ?? false}
      danger={Boolean(error)}
      className="sha-link sha-action-button"
    />
  );

  const withConfirmation = isNotNullOrWhiteSpace(confirmationText) ? (
    <Popconfirm title={confirmationText} onConfirm={() => executer()}>
      {button}
    </Popconfirm>
  ) : (
    button
  );

  return isDefined(error) ? (
    <Popover title={error.message} content={<>{error.details}</>} trigger="hover" placement="topLeft">
      {withConfirmation}
    </Popover>
  ) : (
    <>{withConfirmation}</>
  );
};

export default ActionButton;
