import { SettingsMigrationContext } from "@/interfaces";
import { IConfigurableFormComponent } from "@/providers";
import { getChildComponents, getClosestComponent } from "@/providers/form/utils";
import { isDefined } from "@/utils";
import { ITableContextBaseProps } from "../dataTable/tableContext/models";
import { deepCopyViaJson } from "@/utils/object";

interface IComponentWithDatasetId extends IConfigurableFormComponent { datasetId?: string | undefined };

export const migrateDataContextToDatasetId = <T>(prev: IComponentWithDatasetId, context: SettingsMigrationContext): T => {
  if (isDefined(prev.datasetId)) return prev as T;
  const dataContextId = getClosestComponent(prev.id, context, 'dataContext')?.id;
  if (!isDefined(dataContextId)) return prev as T;
  // deep search crosses nested data contexts - keep only tables/lists whose
  // closest data context is this one, otherwise the filter would bind to an inner dataset
  const belongsToContext = (component: IConfigurableFormComponent): boolean =>
    getClosestComponent(component.id, context, 'dataContext')?.id === dataContextId;
  const tables = getChildComponents(dataContextId, context, 'datatable', true).filter(belongsToContext);
  const lists = getChildComponents(dataContextId, context, 'datalist', true).filter(belongsToContext);
  const tableId = tables.length > 0 ? tables[0]?.id : lists.length > 0 ? lists[0]?.id : undefined;
  return { ...prev, datasetId: tableId } as T;
};

export const migrateDataContextToControl = <T>(control: T, context: ITableContextBaseProps): T => {
  return {
    ...control,
    // BREAKING CHANGE: If sourceType is 'Form', then propertyName of dataContext can be lost
    sourceType: context.sourceType,
    entityType: context.entityType,
    endpoint: context.endpoint,
    customReorderEndpoint: context.customReorderEndpoint,
    dataFetchingMode: context.dataFetchingMode,
    defaultPageSize: context.defaultPageSize,
    grouping: deepCopyViaJson(context.grouping),
    sortMode: context.sortMode,
    strictSortBy: context.strictSortBy,
    strictSortOrder: context.strictSortOrder,
    standardSorting: deepCopyViaJson(context.standardSorting),
    allowReordering: context.allowReordering,
    permanentFilter: deepCopyViaJson(context.permanentFilter),
    disableRefresh: context.disableRefresh,
    onBeforeRowReorder: deepCopyViaJson(context.onBeforeRowReorder),
    onAfterRowReorder: deepCopyViaJson(context.onAfterRowReorder),
  };
};
