import { CellProps } from 'react-table';
import { ITableColumn } from '@/interfaces';
import { IPropertyMetadata } from '@/interfaces/metadata';
import { ITableDataColumn, ITableFormColumn } from '@/providers/dataTable/interfaces';
import { IFieldComponentProps } from '@/providers/datatableColumnsConfigurator/models';

interface IHasColumnConfig<TConfig extends ITableColumn> {
  columnConfig: TConfig;
}
interface IHasPropertyMetadata {
  propertyMeta?: IPropertyMetadata | undefined;
}
export interface IConfigurableCellProps<TConfig extends ITableColumn>
  extends IHasPropertyMetadata,
  IHasColumnConfig<TConfig> { }

export interface ICommonCellProps<TConfig extends ITableColumn, D extends object = object, V = unknown>
  extends CellProps<D, V>,
  IConfigurableCellProps<TConfig> { }

export type IDataCellProps<D extends object = object, V = unknown> =
  IConfigurableCellProps<ITableDataColumn> & Partial<CellProps<D, V>>;

export interface ICalcCellProps<D extends object = object, V = unknown> extends IDataCellProps<D, V> {
  calcExpression?: string | undefined;
}

export type IRendererCellProps<D extends object = object, V = unknown> = ICommonCellProps<ITableDataColumn, D, V>;

export interface IFormCellProps<D extends object = object, V = unknown> extends ICommonCellProps<ITableFormColumn, D, V> {
  /** FormId GUID */
  parentFormId?: string | undefined;
  /** `Module`/`FormName` */
  parentFormName?: string | undefined;
}

export interface IComponentWrapperProps {
  context?: string | undefined;
  customComponent: IFieldComponentProps;
  columnConfig: ITableDataColumn;
  propertyMeta?: IPropertyMetadata | undefined;
  defaultRow?: { [key in string]?: unknown } | undefined;
  defaultValue?: unknown | undefined;
  readOnly?: boolean | undefined;
}
