import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { DatasetInstance } from "./instance";
import { IDatasetInstance } from "./models";
import { IRepository } from "./repository/interfaces";
import { DataFetchDependency, DataFetchDependencyStateSwitcher, DatasetEvents } from "./interfaces";
import { IDataTableStateContext } from "./interfaces.state";
import { DataTableActionsContext, DataTableStateContext, IDataTableActionsContext } from "./contexts";
import { throwError } from "@/utils/errors";
import { asyncStorage } from "@/configuration-studio/storage";
import { nanoid } from "@/utils/uuid";

export const useDatasetInstance = <TData extends object = object>(repository: IRepository): IDatasetInstance<TData> => {
  const id = nanoid();
  const [instance] = useState(() => {
    return new DatasetInstance<TData>({
      id,
      repository,
      logEnabled: false,
      storage: asyncStorage,
    });
  });
  instance.updateRepository(repository);

  return instance;
};

export const useDataset = <TData extends object = object>(): IDatasetInstance<TData> => {
  return useDataTableActions() as IDatasetInstance<TData>; // TODO: remove cast when refactoring is done
};

/**
 * Subscribe to the events of the specified dataset instance. Is used when the instance is not available
 * through the context yet (e.g. by the component that registers the data table context)
 */
export const useDatasetInstanceSubscription = <TData extends object = object>(instance: IDatasetInstance<TData> | undefined, eventType: DatasetEvents): object => {
  const [dummy, forceUpdate] = useState({});
  useEffect(() => {
    return instance?.subscribe(eventType, () => {
      forceUpdate({});
    });
  }, [instance, eventType]);

  return dummy;
};

export const useDatasetSubscription = <TData extends object = object>(eventType: DatasetEvents): object => {
  const instance = useDataTableActionsOrUndefined() as IDatasetInstance<TData> | undefined; // TODO: remove cast when refactoring is done
  return useDatasetInstanceSubscription(instance, eventType);
};

const useDataTableStateOrUndefined = (): IDataTableStateContext | undefined => useContext(DataTableStateContext);
const useDataTableState = (): IDataTableStateContext => useDataTableStateOrUndefined() ?? throwError("useDataTableState must be used within a DataTableProvider");

const useDataTableActionsOrUndefined = <TData extends object = object>(): IDataTableActionsContext<TData> | undefined => useContext(DataTableActionsContext) as IDataTableActionsContext<TData> | undefined;
const useDataTableActions = <TData extends object = object>(): IDataTableActionsContext<TData> => useDataTableActionsOrUndefined<TData>() ?? throwError("useDataTableActions must be used within a DataTableProvider");

const useDataTableStoreOrUndefined = <TData extends object = object>(): IDataTableStateContext & IDataTableActionsContext<TData> | undefined => {
  const actionsContext = useDataTableActionsOrUndefined<TData>();
  const stateContext = useDataTableStateOrUndefined();

  return useMemo<IDataTableStateContext & IDataTableActionsContext<TData> | undefined>(() => (actionsContext !== undefined && stateContext !== undefined
    ? { ...actionsContext, ...stateContext }
    : undefined), [actionsContext, stateContext]);
};
const useDataTableStore = <TData extends object = object>(): IDataTableStateContext & IDataTableActionsContext<TData> => useDataTableStoreOrUndefined<TData>() ?? throwError("useDataTableStore must be used within a DataTableProvider");

/**
 * Define a dependency of the data fetching. Is used by the components which require some preparation logic before the data can be fetched by the DataTable context
 */
const useDataFetchDependency = (ownerId: string, dataset: IDataTableStateContext & IDataTableActionsContext): DataFetchDependencyStateSwitcher => {
  const depState = useRef<DataFetchDependency>({ state: 'waiting' });
  const { registerDataFetchDependency, unregisterDataFetchDependency } = dataset;

  // dependency should be affected immediately
  registerDataFetchDependency(ownerId, depState.current);
  useEffect(() => {
    registerDataFetchDependency(ownerId, depState.current);

    return () => {
      unregisterDataFetchDependency(ownerId);
    };
  }, [ownerId, registerDataFetchDependency, unregisterDataFetchDependency]);

  // switcher is just a syntactical sugar
  const switcher: DataFetchDependencyStateSwitcher = {
    ready: () => {
      depState.current.state = 'ready';
    },
    waiting: () => {
      depState.current.state = 'waiting';
    },
  };
  return switcher;
};

export const useDatasetState = (): IDataTableStateContext => {
  const instance = useDataset();
  useDatasetSubscription('data');
  return instance.state;
};

export {
  useDataTableStateOrUndefined,
  useDataTableState,
  useDataTableActionsOrUndefined,
  useDataTableActions,
  useDataTableStoreOrUndefined,
  useDataTableStore,
  useDataFetchDependency,
};
