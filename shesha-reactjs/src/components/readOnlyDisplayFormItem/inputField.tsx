import { ReactNode } from 'react';
import * as React from 'react';

interface IInputFieldProps {
  value?: string | number | React.ReactNode;
  style?: React.CSSProperties | undefined;
  children?: React.ReactNode;
  className?: string;
}

function InputField({ value, style, children, className }: IInputFieldProps): ReactNode {
  const { height } = style ?? ({});

  const strValue = String(value ?? '');
  const displayValue = !strValue ? ' ' : value;

  // Apply all styles to single container to avoid double borders
  return (
    <div
      className={className}
      style={{
        ...style,
        whiteSpace: height === 'auto' ? 'pre-wrap' : 'nowrap',
        display: 'flex',
        alignItems: 'center',
        boxSizing: 'border-box',
      }}
    >
      {
        // add space if value is empty to keep base comopnent style
        Boolean(displayValue) ? displayValue : (Boolean(children) ? children : null)
      }
    </div>
  );
}

export default InputField;
