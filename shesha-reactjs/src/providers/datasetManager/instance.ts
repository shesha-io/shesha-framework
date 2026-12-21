import { isDefined } from "@/utils";
import { DatasetTopLevels, IDatasetDescriptor, IDatasetDictionary, IDatasetManagerFullInstance, IRegisterDatasetPayload } from "./models";
import { SubscriptionManager } from "@/utils/subscriptions/subscriptionManager";

export class DatasetManagerInstance implements IDatasetManagerFullInstance {
  id: string;

  parent?: IDatasetManagerFullInstance | undefined;

  private datasets: IDatasetDictionary;

  private managers: IDatasetManagerFullInstance[];

  #subscriptionManager: SubscriptionManager<string, void>;

  constructor(id: string, parent?: IDatasetManagerFullInstance) {
    this.id = id;
    this.parent = parent;

    this.datasets = {};
    this.managers = [];

    this.#subscriptionManager = new SubscriptionManager<string, void>();
  }

  notifySubscribers = (ids: string[]): void => this.#subscriptionManager.notifySubscribers(ids);

  subscribe = (type: string, callback: () => void): () => void => this.#subscriptionManager.subscribe(type, callback);

  registerManagerOnce = (payload: IDatasetManagerFullInstance): void => {
    if (!this.managers.find((x) => x.id === payload.id)) {
      this.managers.push(payload);
      // this.forceUpdate?.();
    }
  };

  unregisterManager = (payload: IDatasetManagerFullInstance): void => {
    const manager = this.managers.find((x) => x.id === payload.id);
    if (manager) {
      this.managers.splice(this.managers.indexOf(manager), 1);
    }
  };

  registerDatasetOnce = (payload: IRegisterDatasetPayload): void => {
    if (!isDefined(this.datasets[payload.id])) {
      this.datasets[payload.id] = { ...payload };
      this.notifySubscribers([payload.id]);
    }
  };

  unregisterDataset = (payload: IRegisterDatasetPayload): void => {
    if (isDefined(this.datasets[payload.id]))
      delete this.datasets[payload.id];
    this.notifySubscribers([payload.id]);
  };

  getLocalDatasets = (topId: DatasetTopLevels): IDatasetDescriptor[] => {
    const datasets: IDatasetDescriptor[] = [];
    for (let key in this.datasets)
      if (Object.hasOwn(this.datasets, key))
        datasets.push(this.datasets[key] as IDatasetDescriptor);

    if (topId === 'all')
      return [...datasets];

    const res = [...datasets];
    this.managers.forEach((manager) => {
      manager.getLocalDatasets('full').forEach((x) => res.push(x));
    });
    return res;
  };

  getDatasets = (): IDatasetDescriptor[] => {
    let root = { ...this } as IDatasetManagerFullInstance;
    while (isDefined(root.parent)) root = root.parent;
    return root.getLocalDatasets('full');
  };

  getDataset = (id: string): IDatasetDescriptor | undefined => {
    return this.getDatasets().find((x) => x.id === id);
  };

  getParent = (): IDatasetManagerFullInstance | undefined => {
    return this.parent;
  };
}
