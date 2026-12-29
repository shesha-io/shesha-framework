import CrudOperationsCell from '@/components/dataTable/cell/crudOperationsCell';
import { CreateDataCell } from '@/components/dataTable/cell/dataCell';
import { DataTableColumn } from '@/components/dataTable/interfaces';
import { FormIdentifier, useMetadataOrUndefined } from '@/providers';
import { ReactNode } from 'react';
import * as React from 'react';
import { ColumnInstance, HeaderPropGetter } from 'react-table';
import { toCamelCase } from '@/utils/string';
import { asPropertiesArray } from '@/interfaces/metadata';
import { calculatePositionShift, calculateTotalColumnsOnFixed, getColumnAnchored } from '@/utils/datatable';
import { IAnchoredColumnProps, isCalculatedColumn, isCrudOperationsColumn, isDataColumn, isFormColumn, ITableRowData } from '@/providers/dataTable/interfaces';
import classNames from 'classnames';
import { useStyles } from './styles/styles';
import { CreateFormCell, ICreateFormCellProps } from '../dataTable/cell/formCell/formCell';
import { isFormFullName } from '@/providers/form/utils';
import CalcCell from '../dataTable/cell/default/calcCell';

const cellProps: HeaderPropGetter<ITableRowData> = (props) => [
  props,
  {
    style: {
      display: 'flex',
      height: '-webkit-fill-available !important',
    },
  },
];

export interface INewRowCellProps<D extends ITableRowData = ITableRowData> {
  column: ColumnInstance<D>;
  row: ColumnInstance<D>[];
  rowIndex?: number | undefined;
  parentFormId?: FormIdentifier | undefined;
}

export const NewRowCell = <D extends ITableRowData = ITableRowData>({ column, row, parentFormId }: INewRowCellProps<D>): ReactNode => {
  const columnConfig = (column as DataTableColumn<D>).originalConfig;

  const metadata = useMetadataOrUndefined()?.metadata;
  const propertyMeta = asPropertiesArray(metadata?.properties, []).find(({ path }) => toCamelCase(path) === column.id);
  const { styles } = useStyles();
  const { key, ...headerProps } = column.getHeaderProps(cellProps as HeaderPropGetter<D>);
  const anchored = getColumnAnchored(column.anchored);
  const index = row.indexOf(column);
  const isFixed = anchored.isFixed;

  let leftColumn: IAnchoredColumnProps = { shift: 0, shadowPosition: 0 };
  let rightColumn: IAnchoredColumnProps = { shift: 0, shadowPosition: 0 };

  const rowColumns = row.map((col) => ({ column: col }));

  if (anchored.isFixed && index > 0) {
    // use first row cell values to calculate the left shift

    if (anchored.direction === 'right') {
      const totalColumns = row.length;
      rightColumn.shadowPosition = totalColumns - calculateTotalColumnsOnFixed(rowColumns, 'right');

      rightColumn.shift = calculatePositionShift(rowColumns, index + 1, totalColumns).reduce(
        (acc, curr) => (acc as number) + curr,
        0,
      );
    } else if (anchored.direction === 'left') {
      leftColumn.shadowPosition = calculateTotalColumnsOnFixed(rowColumns, 'left') - 1;

      leftColumn.shift = calculatePositionShift(rowColumns, 0, index).reduce((acc, curr) => acc + curr, 0);
    }
  }

  const direction = anchored.direction === 'left' ? 'left' : 'right';

  const shiftedBy = leftColumn.shift || rightColumn.shift;

  if (headerProps.style && "position" in headerProps.style)
    delete headerProps.style.position;

  const fixedStyled: React.CSSProperties = {
    [direction]: anchored.direction && shiftedBy,
    height: '100%',
  };

  const numOfFixed = leftColumn.shadowPosition || rightColumn.shadowPosition;

  const hasShadow = numOfFixed === index && anchored.isFixed;

  const parentFormProps: Partial<ICreateFormCellProps> = {};
  if (isFormFullName(parentFormId))
    parentFormProps.parentFormName = `${parentFormId.module}/${parentFormId.name}`;
  else if (typeof parentFormId === 'string' && parentFormId)
    parentFormProps.parentFormId = parentFormId;

  return (
    <div
      {...headerProps}
      style={{ ...headerProps.style, ...fixedStyled }}
      className={classNames(styles.td, {
        [styles.fixedColumn]: isFixed,
        [styles.relativeColumn]: !isFixed,
        [anchored.direction === 'right' ? styles.boxShadowRight : styles.boxShadowLeft]: hasShadow,
        [styles.shaCrudCell]: columnConfig?.columnType === 'crud-operations',
      })}
    >
      {isDataColumn(columnConfig) && (
        <div className={styles.shaCellParentFW}>
          <CreateDataCell columnConfig={columnConfig} propertyMeta={propertyMeta} />
        </div>
      )}
      {isCalculatedColumn(columnConfig) && (
        <div className={styles.shaCellParentFW}>
          <CalcCell columnConfig={columnConfig} propertyMeta={propertyMeta} calcExpression={columnConfig.calcExpression} />
        </div>
      )}
      {isFormColumn(columnConfig) && (
        <CreateFormCell columnConfig={columnConfig} {...parentFormProps} />
      )}
      {isCrudOperationsColumn(columnConfig) && (
        <CrudOperationsCell />
      )}
    </div>
  );
};
