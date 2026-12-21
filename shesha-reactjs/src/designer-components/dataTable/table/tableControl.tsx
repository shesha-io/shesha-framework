import { FCUnwrapped, useComponentValidation, useDataTableStore, useDataTableStoreOrUndefined, useMetadataOrUndefined } from "@/providers";
import { ITableComponentProps } from "./models";
import { isDefined, isNullOrWhiteSpace } from "@/utils";
import { useMemo } from "react";
import { collectMetadataPropertyPaths, flattenConfiguredColumns, getDataColumnAccessor } from "./utils";
import { isPropertiesArray } from "@/interfaces";
import { ColumnsItemProps } from "@/providers/datatableColumnsConfigurator/models";
import { parseFetchError } from "../utils";
import { StandaloneTable } from "./standaloneTable";
import { useComponentApi } from "@/providers/componentApi/hooks";
import { DataTableApi } from "@/componentsApi/dataTableApi";
import { TableWrapper } from "./tableWrapper";

import apiCode from "../../../componentsApi/dataTableApi.ts?raw";
import { BackendRepositoryType } from "@/providers/dataTable/repository/backendRepository";
import { useDataset, useDatasetSubscription } from "@/providers/dataTable/hooks";

const columnsMismatchError = 'CONFIGURATION ERROR: The DataTable columns do not match the data source. Please change the columns configured to suit your data source.';

// Factory component that conditionally renders TableWrapper or StandaloneTable based on data context
const TableComponentFactory: React.FC<{ model: ITableComponentProps; columnsMismatch: boolean }> = ({ model, columnsMismatch }) => {
  const store = useDataTableStore();

  const updateApi = useDatasetSubscription('editableRow');

  const { editableRow } = useDataset();

  const {
    refreshTable, exportToExcel, changeQuickSearch, performQuickSearch, toggleAdvancedFilter, setRowData, onGroup: group, onSort: sort, changeSelectedIds, clearSelectedRow, setCurrentPage, changePageSize,
  } = store;

  useComponentApi<DataTableApi>({ model, typeName: 'DataTableApi',
    typeDefinition: { typeName: 'DataTableApi', files: [{ content: apiCode, fileName: 'apis/dataTableApi.ts' }] },
    api: { refreshTable, exportToExcel, changeQuickSearch, performQuickSearch, toggleAdvancedFilter, setRowData, group, sort, changeSelectedIds, clearSelectedRow, setCurrentPage, changePageSize },
    properties: [
      { name: 'tableData', getter: () => store.tableData },
      { name: 'selectedPageSize', getter: () => store.selectedPageSize },
      { name: 'currentPage', getter: () => store.currentPage },
      { name: 'totalPages', getter: () => store.totalPages },
      { name: 'totalRows', getter: () => store.totalRows },
      { name: 'totalRowsBeforeFilter', getter: () => store.totalRowsBeforeFilter },
      { name: 'quickSearch', getter: () => store.quickSearch },
      { name: 'userSorting', getter: () => store.userSorting },
      { name: 'grouping', getter: () => store.grouping },
      { name: 'tableFilter', getter: () => store.tableFilter },
      { name: 'selectedStoredFilterIds', getter: () => store.selectedStoredFilterIds },
      { name: 'selectedRow', getter: () => store.selectedRow },
      { name: 'editableRow', getter: () => editableRow },
      { name: 'selectedIds', getter: () => store.selectedIds },
      { name: 'isFetchingTableData', getter: () => store.isFetchingTableData },
      { name: 'selectedRows', getter: () => store.selectedRows },
    ],
  }, [store, updateApi]);


  // Show TableWrapper when inside DataContext (even with no columns, to allow auto-configuration)
  // Show StandaloneTable only when outside DataContext
  return <TableWrapper {...model} columnsMismatch={columnsMismatch} />;
};

export const TableControl: FCUnwrapped<ITableComponentProps> = (model) => {
  const store = useDataTableStoreOrUndefined();
  const metadata = useMetadataOrUndefined();
  // Extract specific values to avoid including the entire store object in dependencies
  // (store is recreated on every render, which would cause infinite loops)
  const hasStore = isDefined(store);
  const fetchTableDataError = store?.fetchTableDataError;
  const repositoryType = store?.getRepository().repositoryType;
  const isEntitySource = repositoryType === BackendRepositoryType;
  const configuredColumns = useMemo(() => flattenConfiguredColumns(model.items as ColumnsItemProps[]), [model.items]);
  const metadataProperties = useMemo(() => (metadata && isPropertiesArray(metadata.metadata?.properties) ? metadata.metadata.properties : []), [metadata]);
  const metadataPropertyNameSet = useMemo(() => new Set(collectMetadataPropertyPaths(metadataProperties)), [metadataProperties]);
  const dataColumns = useMemo(() => configuredColumns.filter((column) => column.columnType === 'data'), [configuredColumns]);
  const invalidDataColumns = useMemo(() =>
    dataColumns.filter((column) => {
      const candidate = getDataColumnAccessor(column);
      if (!candidate) return true; // Empty candidates are invalid

      // Check if the full path exists
      if (metadataPropertyNameSet.has(candidate)) return false; // Valid - filter out

      // For nested properties (e.g., "module.name"), check if the root property exists
      if (candidate.includes('.')) {
        const firstSegment = candidate.split('.')[0];
        if (!isNullOrWhiteSpace(firstSegment) && metadataPropertyNameSet.has(firstSegment)) return false; // Valid - filter out
      }

      return true; // Invalid - keep in the list
    }),
  [dataColumns, metadataPropertyNameSet]);

  const columnsMismatch = useMemo(() =>
    isEntitySource &&
    dataColumns.length > 0 &&
    metadataPropertyNameSet.size > 0 &&
    invalidDataColumns.length > 0 &&
    invalidDataColumns.length === dataColumns.length, // Only error when ALL columns are invalid
  [dataColumns.length, metadataPropertyNameSet.size, invalidDataColumns.length, isEntitySource]);

  // CRITICAL: Register validation errors - FormComponent will display them
  // Must be called before any conditional returns (React Hooks rules)
  useComponentValidation(() => {
    const errors: Array<{ propertyName: string; error: string }> = [];

    // Parse fetch errors from the store
    if (isDefined(fetchTableDataError))
      errors.push(...parseFetchError(fetchTableDataError));

    // Check for missing context error
    if (!hasStore)
      errors.push({
        propertyName: 'Missing Required Parent Component',
        error: 'CONFIGURATION ERROR: DataTable MUST be placed inside a Data Context component.\nThis component cannot function without a data source.',
      });

    if (columnsMismatch)
      errors.push({ propertyName: 'Column Mismatches', error: columnsMismatchError });

    // Return validation result if there are errors
    if (errors.length > 0)
      return { hasErrors: true, validationType: 'error' as const, errors };

    return undefined;
  }, [store, store?.fetchTableDataError, columnsMismatch]);

  return model.hidden === true ? null : store
    ? <TableComponentFactory model={model} columnsMismatch={columnsMismatch} />
    : <StandaloneTable {...model} />;
};
