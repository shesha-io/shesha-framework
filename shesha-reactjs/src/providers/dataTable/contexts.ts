import {
  IColumnSorting, ITableFilter,
} from './interfaces';
import { createNamedContext } from '@/utils/react';
import { IDataTableActionsContext } from './interfaces.actions';
import { IDataTableStateContext } from './interfaces.state';

const DEFAULT_PAGE_SIZE: number = 10;
const DEFAULT_PAGE_SIZE_OPTIONS = [5, DEFAULT_PAGE_SIZE, 20, 30, 40, 50, 100];

export const MIN_COLUMN_WIDTH = 150;
export const DEFAULT_ACTION_COLUMN_WIDTH = 35;

export interface ITableColumnUserSettings {
  id: string;
  show?: boolean | undefined;
  width?: number | undefined;
}
export interface IDataTableUserConfig {
  pageSize?: number | undefined;
  currentPage?: number | undefined;
  quickSearch: string;

  columns?: ITableColumnUserSettings[] | undefined;
  tableSorting: IColumnSorting[];

  selectedFilterIds?: string[] | undefined;
  advancedFilter?: ITableFilter[] | undefined;
}

export const DATA_TABLE_CONTEXT_INITIAL_STATE: IDataTableStateContext = {
  columns: [],
  groupingColumns: [],
  tableData: [],
  isFetchingTableData: false,
  hasFetchTableDataError: false,
  fetchTableDataError: undefined,
  pageSizeOptions: DEFAULT_PAGE_SIZE_OPTIONS,
  selectedPageSize: DEFAULT_PAGE_SIZE,
  currentPage: 1,
  totalPages: -1,
  totalRows: undefined,
  totalRowsBeforeFilter: undefined,
  quickSearch: "",
  standardSorting: [],
  tableFilter: [],
  selectedIds: [],
  configurableColumns: [],
  tableFilterDirty: undefined,
  modelType: "",
  dataFetchingMode: 'paging',
  selectedRow: undefined,
  selectedRows: [],
  permanentFilter: undefined,
  allowReordering: false,
  onBeforeRowReorder: undefined,
  onAfterRowReorder: undefined,
  customReorderEndpoint: undefined,
  contextValidation: undefined,
  isAdvancedFilterVisible: false,
  isColumnsSelectorVisible: false,
  editableRow: undefined,
};

export interface DataTableFullInstance<TData extends object = object> extends IDataTableStateContext, IDataTableActionsContext<TData> { }

export const DataTableStateContext = createNamedContext<IDataTableStateContext | undefined>(undefined, "DataTableStateContext");

export const DataTableActionsContext = createNamedContext<IDataTableActionsContext | undefined>(undefined, "DataTableActionsContext");
export { type IDataTableStateContext, type IDataTableActionsContext };
