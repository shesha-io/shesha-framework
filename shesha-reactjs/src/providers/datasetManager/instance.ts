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

  notifySubscribers = (ids: string[]): void => {
    if (this.parent)
      this.parent.notifySubscribers(ids);
    else
      this.#subscriptionManager.notifySubscribers(ids);
  };

  subscribe = (type: string, callback: () => void): () => void =>
    this.parent ? this.parent.subscribe(type, callback) : this.#subscriptionManager.subscribe(type, callback);

  registerManagerOnce = (payload: IDatasetManagerFullInstance): void => {
    if (!this.managers.find((x) => x.id === payload.id)) {
      this.managers.push(payload);
      this.notifySubscribers(payload.getLocalDatasets('full').map(({ id }) => id));
    }
  };

  unregisterManager = (payload: IDatasetManagerFullInstance): void => {
    const manager = this.managers.find((x) => x.id === payload.id);
    if (manager) {
      this.managers.splice(this.managers.indexOf(manager), 1);
      this.notifySubscribers(manager.getLocalDatasets('full').map(({ id }) => id));
    }
  };

  registerDatasetOnce = (payload: IRegisterDatasetPayload): void => {
    if (!isDefined(this.datasets[payload.id])) {
      this.datasets[payload.id] = { ...payload };
      this.notifySubscribers([payload.id]);
    }
  };

  unregisterDataset = (payload: IRegisterDatasetPayload): void => {
    if (isDefined(this.datasets[payload.id])) {
      delete this.datasets[payload.id];
      this.notifySubscribers([payload.id]);
    }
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
    if (!this.parent) return this.getLocalDatasets('full');
    let root = this.parent;
    while (isDefined(root.parent)) root = root.parent;
    return root.getLocalDatasets('full');
  };

  getDataset = (id: string): IDatasetDescriptor | undefined => {
    // Prefer the requesting form and its ancestors over other form instances.
    const own = this.getLocalDatasets('all').find((x) => x.id === id);
    if (own) return own;

    for (let scope = this.parent; scope; scope = scope.parent) {
      const local = scope.getLocalDatasets('all').find((x) => x.id === id);
      if (local) return local;
    }

    const descendants = this.getLocalDatasets('full').filter((x) => x.id === id);
    if (descendants.length > 0)
      return descendants.length === 1 ? descendants[0] : undefined;

    // Keep cross-form lookup for IDs that resolve unambiguously.
    const matches = this.getDatasets().filter((x) => x.id === id);
    return matches.length === 1 ? matches[0] : undefined;
  };

  getParent = (): IDatasetManagerFullInstance | undefined => {
    return this.parent;
  };
}
