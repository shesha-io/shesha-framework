import isEqualWith from "lodash/isEqualWith";
import { unproxyValue } from "@/utils/object";
import { ProxyPropertiesAccessors, IProxyWithRefresh, ValueAccessor } from "./observableProxy";
import { CreateTouchableProperty, IPropertyTouched } from "./touchableProperty";
import { isDefined } from "@/utils/nullables";
import { IAnyObject } from "@/interfaces";

/** functions are environment plumbing (accessors, handlers) — recreated per render, never a data change */
const touchedValuesCustomizer = (a: unknown, b: unknown): boolean | undefined =>
  typeof a === 'function' && typeof b === 'function' ? true : undefined;

export class TouchableProxy<T> implements IProxyWithRefresh<T>, IPropertyTouched {
  private _touchedProps: Map<string, unknown>;

  private _propAccessors: Map<string, ValueAccessor<unknown>>;

  private _changed: boolean;

  touched(_propName: string, fullPropName: string, value: unknown): void {
    this._touchedProps.set(fullPropName, value);
  };

  getData(): T {
    return {} as T;
  };

  getPropertyValue(propName: string): unknown {
    if (!this._propAccessors.has(propName))
      return undefined;

    const getter = this._propAccessors.get(propName) ?? (() => undefined);
    const propValue = getter();

    if (typeof propValue === 'function')
      return propValue.bind(this);

    if (typeof propValue === 'object' && isDefined(propValue))
      return CreateTouchableProperty(propValue, this, propName);

    this._touchedProps.set(propName, propValue);

    if (propValue === undefined)
      return undefined;
    if (propValue === null)
      return null;

    return propValue;
  };

  get touchedProps(): Map<string, unknown> {
    return this._touchedProps;
  };

  get changed(): boolean {
    return this._changed;
  };

  addAccessor(propName: string, accessor: ValueAccessor<unknown>): void {
    this._propAccessors.set(propName, accessor);
  };

  checkChanged(): boolean {
    let changed = false;

    this._touchedProps.forEach((value, key) => {
      if (changed)
        return;
      const props = key.split('.');
      let data: unknown = unproxyValue(this.getPropertyValue(props.shift() ?? ""));
      while (props.length > 0) {
        if (data === null || data === undefined) {
          data = undefined;
          break;
        }
        data = (data as IAnyObject)[props.shift() ?? ""];
      }
      data = unproxyValue(data);

      // objects (rows, form data) are routinely recreated with identical content, so compare by
      // value: identity comparison forced a full re-evaluation of every consumer on each render
      if (!isEqualWith(data, unproxyValue(value), touchedValuesCustomizer))
        changed = true;
    });

    this._changed = changed;
    return changed;
  };

  refreshAccessors = (accessors: ProxyPropertiesAccessors<T>): void => {
    this._propAccessors.clear();
    Object.entries(accessors).forEach(([key, value]) => {
      if (typeof (value) === 'function') {
        this._propAccessors.set(key, value as ValueAccessor);
      }
    });
  };

  setAdditionalData = (data: unknown): void => {
    if (typeof data !== 'object')
      return;
    for (let key in data)
      if (Object.hasOwn(data, key))
        this.addAccessor(key, () => (data as IAnyObject)[key]);
  };

  constructor(accessors: ProxyPropertiesAccessors<T>) {
    this._propAccessors = new Map<string, ValueAccessor>();
    this._touchedProps = new Map<string, unknown>();
    this.refreshAccessors(accessors);
    this._changed = true;

    const extraMethods = new Set(['refreshAccessors', 'addAccessor', 'setAdditionalData']);

    return new Proxy(this, {
      get(target, name) {
        const propertyName = name.toString();

        if (propertyName === 'hasOwnProperty')
          return (prop: string | symbol) => isDefined(prop) ? target._propAccessors.has(prop.toString()) : false;

        if (target._propAccessors.has(propertyName))
          return target.getPropertyValue(propertyName);

        if (propertyName in target) {
          const result = (target as IAnyObject)[name];
          return typeof result === 'function' ? result.bind(target) : result;
        }

        return undefined;
      },
      has(target, prop) {
        if (extraMethods.has(prop as string)) return true;

        return target._propAccessors.has(prop.toString());
      },
      ownKeys(target) {
        return Array.from(target._propAccessors.keys());
      },
      getOwnPropertyDescriptor(target, prop) {
        return target._propAccessors.has(prop.toString())
          ? { enumerable: true, configurable: true, writable: false }
          : undefined;
      },
    });
  }
  ;
}

export const makeTouchableProxy = <T = object>(accessors: ProxyPropertiesAccessors<T>): TouchableProxy<T> => {
  const result = new TouchableProxy(accessors);
  return result;
};
