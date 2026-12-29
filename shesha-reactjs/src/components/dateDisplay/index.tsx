import { FC } from 'react';
import * as React from 'react';
import { Tooltip } from 'antd';
import moment from 'moment';
import { tolocalIsoDate } from '@/utils/date';
import { TooltipPlacement } from 'antd/lib/tooltip';

import { isNotNullOrWhiteSpace } from '@/utils/nullables';

export interface IDateDisplayProps {
  format?: string;
  children?: string;
  showTooltip?: boolean;
  dateAgo?: boolean;
  tooltipPlacement?: TooltipPlacement;
}

export const DateDisplay: FC<IDateDisplayProps> = ({
  dateAgo,
  children,
  showTooltip,
  format = 'lll',
  tooltipPlacement = 'top',
}) => {
  const dateString = isNotNullOrWhiteSpace(children) ? tolocalIsoDate(children) : "";

  const getDate = (): React.JSX.Element =>
    dateAgo === true ? <span>{moment(dateString).fromNow()}</span> : <span>{moment(dateString).format(format)}</span>;

  if (showTooltip === true) {
    return (
      <Tooltip placement={tooltipPlacement} title={moment(dateString).format(format)}>
        {getDate()}
      </Tooltip>
    );
  }

  return getDate();
};
