import { useContext, useEffect, useState } from "react";
import { IDatasetManagerFullInstance, IRegisterDatasetPayload } from "./models";
import { DatasetManagerContext } from ".";
import { useEffectOnce } from "@/hooks/useEffectOnce";
import { useDatasetInstanceSubscription } from "../dataTable/hooks";
import { type DataTableFullInstance } from "../dataTable/contexts";
import { isDefined, isNullOrWhiteSpace } from "@/utils";

export const useDatasetManagerOrUndefined = (): IDatasetManagerFullInstance | undefined => useContext(DatasetManagerContext);

export const useDataset = (datasetId: string | undefined): DataTableFullInstance | undefined => {
  const manager = useDatasetManagerOrUndefined();
  const dataset = !isNullOrWhiteSpace(datasetId) ? manager?.getDataset(datasetId)?.dataset : undefined;

  const [,forceUpdate] = useState({});
  useEffect(() => {
    return !isNullOrWhiteSpace(datasetId) ? manager?.subscribe(datasetId, () => forceUpdate({})) : undefined;
  }, [datasetId, manager]);

  useDatasetInstanceSubscription(dataset, 'dataset');
  return isDefined(dataset) ? { ...dataset, ...dataset.state } as DataTableFullInstance : undefined;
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
