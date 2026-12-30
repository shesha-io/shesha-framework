import { toCamelCase } from "@/utils/string";
import { IComponentApi, IComponentApiDescription, ComponentApiProperty } from "./model";
import { isDefined } from "@/utils";


export class ComponentApiInstance implements IComponentApi {
  private parent?: IComponentApi | undefined;

  private nestedApis: Map<string, IComponentApi>;

  private componentApis: Map<string, IComponentApiDescription>;

  private _components: Record<string, Record<string, unknown>> = {};

  private onApiChange: (() => void) | undefined;

  public get components(): Record<string, Record<string, unknown>> {
    return this._components;
  }

  id: string;

  constructor(id: string, parent?: IComponentApi, onApiChange?: () => void) {
    this.id = id;
    this.parent = parent;
    this.nestedApis = new Map<string, IComponentApi>();
    this.componentApis = new Map<string, IComponentApiDescription>();
    this.onApiChange = onApiChange;
    if (isDefined(this.parent)) this.parent.registerNestedApi(this);
  }

  updateParent(api: IComponentApi | undefined): void {
    this.parent = api;
    this.parent?.registerNestedApi(this);
  }

  dispose(): void {
    // remove self from parent
    this.parent?.unregisterNestedApi(this);
    // re-route nested APIs to new parent
    this.nestedApis.forEach((api) => api.updateParent(this.parent));
  }

  /** refresh all APIs, trigger re-render all components */
  refreshApi(ids?: string[] | undefined): void {
    // skip refreshing own API to avoid recurively refresh
    if (ids?.includes(this.id) ?? false) return;
    this.onApiChange?.();
    if (!isDefined(ids))
      ids = [];
    ids.push(this.id);
    this.parent?.refreshApi(ids);
    this.nestedApis.forEach((api) => api.refreshApi(ids));
  }

  registerNestedApi(api: IComponentApi): void {
    this.nestedApis.set(api.id, api);
  }

  unregisterNestedApi(api: IComponentApi): void {
    this.nestedApis.delete(api.id);
  }

  getComponents(): IComponentApiDescription[] {
    const parentList = this.parent?.getComponents();
    const list = Array.from(this.componentApis.values());
    const localNames = new Set(list.map((x) => x.componentName));
    parentList?.forEach((x) => {
      // add only components with unique names (leave only closest components in hierarchy)
      if (!localNames.has(x.componentName))
        list.push(x);
    });
    return list;
  };

  refreshComponents(): void {
    this._components = {};
    const components = this.getComponents();
    components.forEach((component) => {
      if (component.api === undefined || !component.componentName) return;
      // If duplicate componentName then earlier component's API will be overwritten
      this._components[component.componentName] = component.api;
    });

    this.nestedApis.forEach((api) => api.refreshComponents());
  };

  // ToDo: AS - review component naming rules, there are can be duplicates and incorrect names
  updateApi<T extends object = Record<string, unknown>>(api: IComponentApiDescription<T>): void {
    const componentName = toCamelCase(api.componentName, { keepLeadingSeparators: false });
    if (!componentName || !api.id) return;
    const existsApi = this.componentApis.get(api.id);
    const localApi = (existsApi ?? { id: api.id }) as IComponentApiDescription<T>;
    if (localApi.api === undefined) localApi.api = { } as T;
    localApi.componentName = componentName;
    if (isDefined(api.typeDefinition) && (localApi.typeDefinition === undefined || (localApi.definitionLevel ?? 0) <= api.level)) {
      // Component APIs are always nullable because they may not have been initialized yet at some point in the lifecycle.
      localApi.typeDefinition = { ...api.typeDefinition };
      localApi.definitionLevel = api.definitionLevel ?? api.level;
    }
    if (isDefined(api.componentModel))
      localApi.componentModel = api.componentModel;
    if (isDefined(api.metadata))
      localApi.metadata = api.metadata;
    if (api.isInput === true)
      localApi.isInput = api.isInput;
    if (localApi.propertiesLevel === undefined) localApi.propertiesLevel = {};
    for (const key in api.api) {
      if (Object.prototype.hasOwnProperty.call(api.api, key) && (localApi.propertiesLevel[key] ?? 0) <= api.level) {
        // update api values and properties
        // Remove any existing property descriptor before reassignment
        // to ensure clean override of getters/setters
        delete localApi.api[key];
        localApi.api[key] = api.api[key];
        localApi.propertiesLevel[key] = api.level;
      }
    }
    api.properties?.forEach((property) => {
      if (localApi.propertiesLevel === undefined) localApi.propertiesLevel = {};
      if (isDefined(localApi.api) && (localApi.propertiesLevel[String(property.name)] ?? 0) <= api.level && (!(property.name in localApi.api) || property.skipIfExists !== true)) {
        this.createOrUpdateApiProperty(localApi.api as T, { name: property.name, getter: property.getter, setter: property.setter });
        localApi.propertiesLevel[String(property.name)] = api.level;
      }
    });
    this.componentApis.set(api.id, localApi as IComponentApiDescription);

    if (!isDefined(existsApi)) {
      this.refreshComponents();
    }
  };

  removeApi(id: string): void {
    this.componentApis.delete(id);
    this.refreshComponents();
  };

  getApi<PT extends Record<string, unknown>>(componentNameOrId: string): IComponentApiDescription<PT> | undefined {
    return (Array.from(this.componentApis.values()).find((x) => x.componentName === componentNameOrId) ?? this.componentApis.get(componentNameOrId)) as IComponentApiDescription<PT> | undefined;
  };

  createOrUpdateApiProperty<PT extends object = Record<string, unknown>>(data: PT, property: ComponentApiProperty<PT>): void {
    const oldSetter = Object.getOwnPropertyDescriptor(data, property.name)?.set;
    const oldGetter = Object.getOwnPropertyDescriptor(data, property.name)?.get;
    Object.defineProperty(data, property.name, {
      get: property.getter ?? oldGetter ?? (() => console.warn(`Getter is not configured for ${String(property.name)}`)),
      set: property.setter ?? oldSetter ?? (() => console.warn(`Setter is not configured for ${String(property.name)}`)),
      enumerable: true,
      configurable: true,
    });
  };
}
