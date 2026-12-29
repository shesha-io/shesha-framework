
import { SortingRule } from 'react-table';
import { IConfigurableColumnsProps } from '../datatableColumnsConfigurator/models';
import {
  ColumnFilter,
  IPublicDataTableActions,
  IStoredFilter,
  ITableFilter,
  IndexColumnFilterOption,
  DataFetchDependency,
  ISortingItem,
  ITableRowData,
  RowSelection,
  FilterExpression,
} from './interfaces';
import { IRepository } from './repository/interfaces';
import { DragState, IColumnWidth } from './interfaces';
import { IEditableRow } from './models';
import { ICrudActions } from './interfaces.state';

interface _PagerActions {
  setCurrentPage: (page: number) => void;
  changePageSize: (size: number) => void;
};

interface _FilterActions {
  changeFilterOption: (filterColumnId: string, filterOptionValue: IndexColumnFilterOption) => void;
  changeFilter: (filterColumnId: string, filterValue: ColumnFilter) => void;
  applyFilters: () => Promise<void>;
  clearFilters: () => void; // to be removed
  /** change quick search text without refreshing of the table data */
  changeQuickSearch: (val: string) => void;
  /** change quick search and refresh table data */
  performQuickSearch: (val: string) => void;

  setPredefinedFilters: (filters: IStoredFilter[]) => void;
  setPermanentFilter: (filter: FilterExpression | undefined) => void;
  getCurrentFilter: () => ITableFilter[];
  toggleAdvancedFilter: (isVisible?: boolean | undefined) => void;
  toggleColumnFilter: (columnIds: string[]) => void;
  removeColumnFilter: (columnIdToRemoveFromFilter: string) => void;
  changeSelectedStoredFilterIds: (selectedStoredFilterIds: string[]) => void;
};

interface _ColumnsActions {
  toggleColumnVisibility: (val: string) => void;
  toggleColumnsSelector: (isVisible?: boolean | undefined) => void;
  /**
   * Register columns in the table context. Is used for configurable tables
   */
  registerConfigurableColumns: (ownerId: string, columns: IConfigurableColumnsProps[]) => void;
  /**
   * Call this function to indicate that your component (table/list) require columns
   */
  requireColumns: () => void;
  setColumnWidths: (widths: IColumnWidth[]) => void;
};

interface _DataActions {
  /**
   * Get current repository of the datatable
   */
  getRepository: () => IRepository;
  updateRepository: (repository: IRepository) => void;
  registerDataFetchDependency: (ownerId: string, dependency: DataFetchDependency) => void;
  unregisterDataFetchDependency: (ownerId: string) => void;
  /**
   * Set row data after inline editing
   */
  setRowData: (rowIndex: number, data: ITableRowData) => void;
};

interface _SelectionActions {
  changeSelectedIds: (selectedIds: string[]) => void;
  setSelectedRow: (index: number, row: ITableRowData) => void;
  clearSelectedRow: () => void;
  setMultiSelectedRow: (rows: RowSelection<ITableRowData>[] | RowSelection<ITableRowData>) => void;
};

interface _ReorderActions {
  setDragState: (dragState: DragState) => void;
}

interface _SortingActions {
  onSort: (sorting: SortingRule<ITableRowData>[]) => void;
};

interface _GroupingActions {
  onGroup: (grouping: ISortingItem[]) => void;
};

interface _EditableRowAction<TData extends object = object> {
  setEditableRow: (payload: IEditableRow<TData> | undefined) => void;
  clearEditableRow(payload: unknown): void;
  updateEditableRowData: (data: TData | undefined) => void;
}

export interface IDataTableActionsContext<TData extends object = object> extends
  IPublicDataTableActions,
  _PagerActions,
  _FilterActions,
  _ColumnsActions,
  _DataActions,
  _SelectionActions,
  _ReorderActions,
  _SortingActions,
  _GroupingActions,
  _EditableRowAction<TData> {
  changeActionedRow: (data: ITableRowData) => void;
  registerCrudActions: (payload: ICrudActions) => void;
}
