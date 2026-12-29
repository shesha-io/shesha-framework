import { useCallback, useContext, useSyncExternalStore } from "react";
import { IDatasetManagerFullInstance, IRegisterDatasetPayload } from "./models";
import { DatasetManagerContext } from ".";
import { useEffectOnce } from "@/hooks/useEffectOnce";
import { useDatasetInstanceSubscription } from "../dataTable/hooks";
import { type DataTableFullInstance } from "../dataTable/contexts";
import { isDefined, isNullOrWhiteSpace } from "@/utils";

export const useDatasetManagerOrUndefined = (): IDatasetManagerFullInstance | undefined => useContext(DatasetManagerContext);

export const useDataset = <TData extends object = object>(datasetId: string | undefined): DataTableFullInstance<TData> | undefined => {
  const manager = useDatasetManagerOrUndefined();
  const subscribe = useCallback((callback: () => void) =>
    (!isNullOrWhiteSpace(datasetId) ? manager?.subscribe(datasetId, callback) : undefined) ?? (() => {}),
  [datasetId, manager]);
  const getSnapshot = useCallback(() =>
    !isNullOrWhiteSpace(datasetId) ? manager?.getDataset(datasetId)?.dataset : undefined,
  [datasetId, manager]);
  const dataset = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useDatasetInstanceSubscription(dataset, 'data');
  return isDefined(dataset) ? { ...dataset, ...dataset.state } as DataTableFullInstance<TData> : undefined;
};

export const useDatasetManagerRegister = (payload: IDatasetManagerFullInstance): void => {
  const manager = useDatasetManagerOrUndefined()?.getParent();
  useEffectOnce(() => {
    manager?.registerManagerOnce(payload);
    return () => manager?.unregisterManager(payload);
  });
};

export const useDatasetRegister = (payload: IRegisterDatasetPayload): void => {
  const manager = useDatasetManagerOrUndefined();
  useEffectOnce(() => {
    manager?.registerDatasetOnce(payload);
    return () => manager?.unregisterDataset(payload);
  });
};
