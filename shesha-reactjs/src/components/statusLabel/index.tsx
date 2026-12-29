import { FC } from 'react';
import { Tag } from 'antd';
import invertColor from 'invert-color';
import { css, cx } from 'antd-style';

import { isNotNullOrWhiteSpace } from '@/utils/nullables';

const COLORS: Record<string, string> = {
  red: '#FF0000',
  pink: '#FFC0CB',
  purple: '#800080',
  SkyBlue: '#00bfff',
  indigo: '#4B0082',
  blue: '#0000ff',
  lightblue: '#add8e6',
  cyan: '#00ffff',
  teal: '#008080',
  green: '#008000',
  lightgreen: '#00ff00',
  lime: '#00ff00',
  yellow: '#ffff00',
  amber: '#ffbf00',
  orange: '#ffa500',
  deeporange: '#ffa500',
  brown: '#a52a2a',
  grey: '#808080',
  bluegrey: '#6699cc',
  aeroblue: '#BFE6D7',
};

type StatusLabelColor =
  | 'red' |
  'pink' |
  'purple' |
  'indigo' |
  'blue' |
  'lightblue' |
  'cyan' |
  'teal' |
  'green' |
  'lightgreen' |
  'lime' |
  'yellow' |
  'amber' |
  'orange' |
  'deeporange' |
  'brown' |
  'grey' |
  'bluegrey' |
  'aeroblue';

export interface IStatusLabelProps {
  text: string;
  color?: StatusLabelColor;
  customColor?: string;
}

const StatusLabel: FC<IStatusLabelProps> = ({ text, color }) => {
  const hexColor = isNotNullOrWhiteSpace(color) ? COLORS[color] : undefined;

  const className = cx("sha-status-label", css`
    text-transform: uppercase;
    text-align: center;
    margin: 3px 0;
  `);

  return (
    <Tag className={className} style={isNotNullOrWhiteSpace(hexColor) ? { color: invertColor(hexColor, true), background: hexColor } : {}}>
      {text}
    </Tag>
  );
};

export default StatusLabel;
