import { IDatasetInstance } from "../dataTable/models";

export type DatasetTopLevels =
  /** All datasets from this Dataset manager */
  'all' |
  /** All available datasets */
  'full'
;

export interface IDatasetDescriptor {
  id: string;
  name: string;
  dataset: IDatasetInstance;
}

export interface IDatasetDictionary {
  [key: string]: IDatasetDescriptor;
}

export interface IRegisterDatasetPayload {
  id: string;
  name: string;
  dataset: IDatasetInstance;
}

interface IDatasetManagerState {
  id: string;
  parent?: IDatasetManagerFullInstance | undefined;
}

interface IDatasetManagerActions {
  notifySubscribers: (ids: string[]) => void;
  subscribe: (type: string, callback: () => void) => () => void;
  registerManagerOnce: (payload: IDatasetManagerFullInstance) => void;
  unregisterManager: (payload: IDatasetManagerFullInstance) => void;
  registerDatasetOnce: (payload: IRegisterDatasetPayload) => void;
  unregisterDataset: (payload: IRegisterDatasetPayload) => void;
  getLocalDatasets: (topId: DatasetTopLevels) => IDatasetDescriptor[];
  getDatasets: () => IDatasetDescriptor[];
  getDataset: (id: string) => IDatasetDescriptor | undefined;
  getParent: () => IDatasetManagerFullInstance | undefined;
}

export interface IDatasetManagerFullInstance extends IDatasetManagerState, IDatasetManagerActions { }
