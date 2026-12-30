import moment from 'moment';
import { ReactNode } from 'react';
import { IDataCellProps } from '../interfaces';

import { isDefined, undefinedIfEmpty } from '@/utils/nullables';

type IDateCellProps<D extends object = object, V = unknown> = IDataCellProps<D, V>;

const DateCell = <D extends object = object, V = unknown>(props: IDateCellProps<D, V>): ReactNode => {
  return isDefined(props.value) && Boolean(props.value) ? <>{moment(props.value).format(undefinedIfEmpty(props.propertyMeta?.dataFormat) ?? ('DD/MM/YYYY'))}</> : undefined;
};

export default DateCell;
