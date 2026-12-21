import { FC, PropsWithChildren, useEffect } from "react";
import { useDeepCompareEffect } from "@/hooks/useDeepCompareEffect";
import { useDatasetInstance, useDatasetInstanceSubscription, useDatasetState, useDatasetSubscription } from "./hooks";
import { DataTableActionsContext, DataTableStateContext } from "./contexts";
import { useConfigurableActionImplementation } from "../configurableActionsDispatcher";
import { IDataTableProviderBaseProps } from "./provider.props";
import { IHasModelType, IHasRepository } from "./repository/interfaces";
import { IDatasetInstance } from "./models";
import { useComponentApiProvider } from "../componentApi/provider";
import { ExportToExcelAction, RefreshTableAction, ToggleAdvancedFilterAction, ToggleColumnsSelectorAction } from "./configurableActions";

const TempDataSetBridge: FC<PropsWithChildren> = ({ children }) => {
  // fire api refresh on any Dataset change
  const componentApiProvider = useComponentApiProvider();
  const dummy = useDatasetSubscription('data');
  useEffect(() => {
    componentApiProvider?.refreshApi();
  }, [componentApiProvider, dummy]);


  const state = useDatasetState();
  return (
    <DataTableStateContext.Provider value={state}>
      {children}
    </DataTableStateContext.Provider>
  );
};

export interface IDataTableProviderWithRepositoryProps extends IDataTableProviderBaseProps, IHasRepository, IHasModelType { }

type DataTableProviderWithRepositoryWithContextProps = {
  userConfigId: string;
  actionOwnerId: string;
  actionOwnerName: string;
  instance: IDatasetInstance;
};
const DataTableProviderWithRepositoryWithContext: FC<PropsWithChildren<DataTableProviderWithRepositoryWithContextProps>> = (props) => {
  const {
    children,
    actionOwnerId = "",
    actionOwnerName = "",
    instance,
  } = props;

  // The data context below publishes `instance.state` to scripts (`contexts.<name>.selectedRow` etc.).
  // `updateState` replaces the state object instead of mutating it, so without this subscription the
  // component never re-renders on dataset changes and the context keeps exposing the state captured
  // on mount - row selection, fetched data and paging never reach the scripts.
  useDatasetInstanceSubscription(instance, 'data');

  useConfigurableActionImplementation(actionOwnerId, RefreshTableAction, {
    owner: actionOwnerName,
    executer: () => {
      return instance.refreshTable();
    },
  }, [instance]);

  useConfigurableActionImplementation(actionOwnerId, ExportToExcelAction, {
    owner: actionOwnerName,
    executer: () => {
      return instance.exportToExcel();
    },
  }, [instance]);

  useConfigurableActionImplementation(actionOwnerId, ToggleAdvancedFilterAction, {
    owner: actionOwnerName,
    executer: () => {
      instance.toggleAdvancedFilter();
      return Promise.resolve();
    },
  }, [instance]);

  useConfigurableActionImplementation(actionOwnerId, ToggleColumnsSelectorAction, {
    owner: actionOwnerName,
    executer: () => {
      instance.toggleColumnsSelector();
      return Promise.resolve();
    },
  }, [instance]);

  return children;
};

export const DataTableProviderWithRepository: FC<PropsWithChildren<IDataTableProviderWithRepositoryProps>> = (props) => {
  const {
    children,
    repository,
    userConfigId = "",
    sortMode,
    standardSorting,
    strictSortBy,
    strictSortOrder,
    allowReordering = false,
    customReorderEndpoint,
    actionOwnerId = "",
    actionOwnerName = "",
    dataFetchingMode,
    permanentFilter,
    permanentFilterReady = true,
    needToRegisterContext = true,
    initialPageSize,
    grouping,
    onBeforeRowReorder,
    onAfterRowReorder,
  } = props;

  const instance = useDatasetInstance(repository);
  useDeepCompareEffect(() => {
    // hold fetching while the permanent filter is still evaluating, otherwise the first fetch
    // goes out unfiltered and flashes unrelated records
    instance.registerDataFetchDependency('permanentFilter', { state: permanentFilterReady ? 'ready' : 'waiting' });
    void instance.init({
      metadata: undefined,
      userConfigId: userConfigId,
      sortMode: sortMode ?? "standard",
      standardSorting: standardSorting,
      strictSortBy: strictSortBy,
      strictSortOrder: strictSortOrder,
      allowReordering: allowReordering,
      customReorderEndpoint: customReorderEndpoint,
      dataFetchingMode: dataFetchingMode,
      initialPageSize: initialPageSize,
      permanentFilter: permanentFilter,
      grouping: grouping,
      onBeforeRowReorder: onBeforeRowReorder,
      onAfterRowReorder: onAfterRowReorder,
    });
  }, [
    instance,
    userConfigId,
    sortMode,
    permanentFilter,
    permanentFilterReady,
    dataFetchingMode,
    initialPageSize,
    standardSorting,
    strictSortBy,
    strictSortOrder,
    grouping,
    allowReordering,
    customReorderEndpoint,
    onBeforeRowReorder,
    onAfterRowReorder,
  ]);

  const content = (
    <DataTableActionsContext.Provider value={instance}>
      <TempDataSetBridge>
        {children}
      </TempDataSetBridge>
    </DataTableActionsContext.Provider>
  );

  return needToRegisterContext
    ? (
      <DataTableProviderWithRepositoryWithContext
        userConfigId={userConfigId}
        actionOwnerId={actionOwnerId}
        actionOwnerName={actionOwnerName}
        instance={instance}
      >
        {content}
      </DataTableProviderWithRepositoryWithContext>
    )
    : <>{content}</>;
};
