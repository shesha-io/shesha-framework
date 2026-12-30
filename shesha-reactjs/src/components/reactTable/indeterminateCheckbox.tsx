import { isDefined } from '@/utils/nullables';
import { FC, useEffect } from 'react';
import * as React from 'react';
import { TableToggleRowsSelectedProps } from 'react-table';

type CheckBoxProps = Partial<TableToggleRowsSelectedProps> & { ref?: React.RefObject<HTMLInputElement | null> };

export const IndeterminateCheckbox: FC<CheckBoxProps> = ({ indeterminate, ref, ...rest }) => {
  useEffect(() => {
    if (isDefined(ref) && isDefined(ref.current) && indeterminate === true)
      ref.current.indeterminate = indeterminate;
  }, [ref, indeterminate]);

  return <input type="checkbox" ref={ref} {...rest} />;
};

IndeterminateCheckbox.displayName = "IndeterminateCheckbox";
