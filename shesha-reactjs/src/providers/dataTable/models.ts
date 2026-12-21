import { IModelMetadata } from "@/interfaces";
import { IConfigurableActionConfiguration } from "@/providers/configurableActionsDispatcher";
import { IDataTableActionsContext } from "./interfaces.actions";
import { IDataTableStateContext } from "./interfaces.state";
import { ColumnSorting, DataFetchingMode, DatasetEvents, FilterExpression, GroupingItem, ISortingItem, SortMode } from "./interfaces";
import { SubscribeFunc } from "@/utils/subscriptions/subscriptionManager";
import { IFormApi } from "../form/formApi";

export type DatatableInitArgs = {
  // TODO V1: move outside the provider, it's used for generation of default columns only
  metadata: IModelMetadata | undefined;
  userConfigId: string | undefined;
  sortMode: SortMode;

  dataFetchingMode: DataFetchingMode;
  initialPageSize?: number | undefined;

  currentPage?: number | undefined;
  standardSorting?: ISortingItem[] | undefined;
  strictSortBy?: string | undefined;
  strictSortOrder?: ColumnSorting | undefined;

  grouping?: GroupingItem[] | undefined;

  allowReordering?: boolean | undefined;
  /**
   * Custom reorder endpoint
   */
  customReorderEndpoint?: string | undefined;

  permanentFilter?: FilterExpression | undefined;

  /**
   * Action to execute before row reorder (allows validation and cancellation)
   */
  onBeforeRowReorder?: IConfigurableActionConfiguration | undefined;

  /**
   * Action to execute after row reorder (receives API response)
   */
  onAfterRowReorder?: IConfigurableActionConfiguration | undefined;
};

export interface IEditableRow<TData extends object = object> {
  form: IFormApi<TData>;
  calculatedColumns: Record<string, unknown>;
}

export type IDatasetInstance<TData extends object = object> = IDataTableActionsContext<TData> & {
  init: (args: DatatableInitArgs) => Promise<void>;
  state: IDataTableStateContext;
  subscribe: SubscribeFunc<DatasetEvents, IDatasetInstance<TData>>;

  editableRow: IEditableRow<TData> | undefined;
};
