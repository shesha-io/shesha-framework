import { isDefined, isNullOrWhiteSpace } from "@/utils/nullables";
import cleanDeep from "clean-deep";
import { isPlainObject, mergeWith } from "lodash";
import moment from "moment";
import { Path, PathValue } from "./dotnotation";
import { TouchableArrayProperty, TouchableProperty } from "@/providers/form/touchableProperty";
import { TouchableProxy } from "@/providers/form/touchableProxy";
import { ShaArrayAccessProxy, ShaObjectAccessProxy } from "@/providers/dataContextProvider/contexts/shaDataAccessProxy";
import { WritableDraft } from "@reduxjs/toolkit";
import { StorageArrayProperty, StorageProperty } from "@/providers/dataContextProvider/contexts/storageProxy";
import { ObservableProxy } from "@/providers/form/observableProxy";
import { isEntityReferenceId } from "./entity";

export const jsonSafeParse = <T = unknown>(value: string | null | undefined, defaultValue?: T): T | undefined => {
  try {
    return isNullOrWhiteSpace(value)
      ? defaultValue
      : typeof value === "string"
        ? JSON.parse(value)
        : defaultValue;
  } catch {
    return defaultValue;
  }
};

export const isProxy = <TValue>(value: TValue): boolean => {
  return isDefined(value) && (
    value instanceof TouchableProperty ||
    value instanceof TouchableArrayProperty ||
    value instanceof TouchableProxy ||
    value instanceof ShaArrayAccessProxy ||
    value instanceof ShaObjectAccessProxy ||
    value instanceof StorageProperty ||
    value instanceof StorageArrayProperty ||
    value instanceof ObservableProxy
  );
};

const resolveProxy = (value: unknown): unknown => {
  if (value instanceof TouchableProperty ||
    value instanceof TouchableArrayProperty ||
    value instanceof TouchableProxy ||
    value instanceof StorageProperty ||
    value instanceof StorageArrayProperty)
    return value.getData();
  if (value instanceof ShaArrayAccessProxy || value instanceof ShaObjectAccessProxy)
    return value.getAccessorValue();
  if (value instanceof ObservableProxy)
    return Array.isArray(value) ? [...value] : { ...value };
  return value;
};

/**
 * Resolves a proxy (or a chain of proxies) to the data it points at. Callers keep the declared `TValue`
 * because the proxies are typed as the data they wrap; the resolved data is what that type describes.
 */
export const unproxyValue = <TValue = unknown>(value: TValue): TValue => {
  // a proxy may resolve to another proxy; stop at the first one seen twice so a cycle cannot recurse forever
  const seen = new Set<unknown>();
  let current: unknown = value;
  while (isProxy(current) && !seen.has(current)) {
    seen.add(current);
    current = resolveProxy(current);
  }
  return current as TValue;
};

/** A plain object (not an array, not a class instance): the shape settings and JsonLogic nodes share. */
export const isRecord = (value: unknown): value is Record<string, unknown> => isPlainObject(value);

/** Operators a saved filter can contain. An object whose keys are all operators is an expression tree, not a settings bag. */
const JSON_LOGIC_OPERATORS = new Set([
  'and', 'or', '!', '!!', '==', '===', '!=', '!==', '<', '<=', '>', '>=', 'in', 'var', 'if', 'missing', 'missing_some',
  'evaluate', 'startsWith', 'endsWith', 'is_satisfied', 'now', 'date_add', 'datetime_add', 'toLowerCase', 'toUpperCase',
  'cat', 'substr', 'merge', '+', '-', '*', '/', '%', 'min', 'max', 'map', 'filter', 'reduce', 'all', 'some', 'none',
]);

/**
 * True for a JsonLogic node: exactly one operator key whose argument is a list, a nested node, or a `var` path.
 * Such nodes are values to replace, never structures to merge: merging `{or}` into `{and}` corrupts both.
 * `{ min: 1, max: 10 }` is a settings bag, not a node, and still merges field by field.
 */
const OBJECT_ARGUMENT_OPERATORS = new Set(['!', '!!', 'is_satisfied']);

export const isJsonLogicNode = (value: unknown): value is Record<string, unknown> => {
  if (!isRecord(value)) return false;
  const keys = Object.keys(value);
  const key = keys[0];
  if (keys.length !== 1 || key === undefined || !JSON_LOGIC_OPERATORS.has(key)) return false;
  const args = value[key];
  if (key === 'var') return typeof args === 'string';
  if (Array.isArray(args)) return true;
  return OBJECT_ARGUMENT_OPERATORS.has(key) && isJsonLogicNode(args);
};

const isOpaqueObject = (value: object): boolean =>
  moment.isMoment(value) || value instanceof Date || (typeof Blob !== 'undefined' && value instanceof Blob);

const containsProxy = (value: unknown, seen: WeakSet<object>): boolean => {
  if (!isDefined(value) || typeof value !== 'object') return false;
  if (isProxy(value)) return true;
  if (isOpaqueObject(value) || seen.has(value)) return false;
  seen.add(value);
  if (Array.isArray(value)) return value.some((item) => containsProxy(item, seen));
  return isRecord(value) && Object.values(value).some((item) => containsProxy(item, seen));
};

const unproxyTree = (value: unknown, results: WeakMap<object, unknown>): unknown => {
  if (!isDefined(value) || typeof value !== 'object') return value;
  const plain = unproxyValue(value);
  if (!isDefined(plain) || typeof plain !== 'object' || isProxy(plain) || isOpaqueObject(plain)) return plain;
  if (results.has(plain)) return results.get(plain);

  if (Array.isArray(plain)) {
    const result: unknown[] = [];
    results.set(plain, result); // registered before the children so cycles and shared references resolve to this copy
    plain.forEach((item) => result.push(unproxyTree(item, results)));
    return result;
  }
  if (!isRecord(plain)) return plain;
  const result: Record<string, unknown> = {};
  results.set(plain, result);
  Object.entries(plain).forEach(([key, item]) => {
    result[key] = unproxyTree(item, results);
  });
  return result;
};

/**
 * Replaces every data-access proxy inside `value` with the plain data it points at.
 * Returns the same reference when the tree holds no proxy, so untouched values keep their identity.
 */
export const unproxyDeep = <TValue = unknown>(value: TValue): TValue => {
  return containsProxy(value, new WeakSet()) ? unproxyTree(value, new WeakMap()) as TValue : value;
};

export const deepMergeSkipUndefinedFunc = (objValue: unknown, srcValue: unknown, _key: string): unknown => srcValue === undefined ? objValue : undefined;

const isPropertySettingValue = (value: unknown): boolean =>
  isRecord(value) && (value['_mode'] === 'code' || value['_mode'] === 'value');

export const deepMergeValues = <TObject extends object = object, TSource extends object = object>(
  target: TObject,
  source: TSource | null | undefined,
  action?: (objValue: unknown, srcValue: unknown, key: string, obj: Record<string, unknown>, src: Record<string, unknown>) => unknown,
): TObject & TSource => {
  if (!isDefined(source)) return target as TObject & TSource;
  return mergeWith({ ...target }, source, (objValue: unknown, srcValue: unknown, key: string, obj: TObject | null) => {
    if (action) {
      const result = action(objValue, srcValue, key, obj as Record<string, unknown>, source as Record<string, unknown>);
      if (result !== undefined) return result;
    }

    // handle null
    if (srcValue === null) {
      // reset field to null
      if (typeof (obj) === 'object' && obj !== null)
        (obj as Record<string, unknown>)[key] = null;
      return undefined;
    }

    // handle undefined
    if (srcValue === undefined) {
      // reset field to undefined
      if (typeof (obj) === 'object' && obj !== null)
        (obj as Record<string, unknown>)[key] = undefined;
      return undefined;
    }

    // handle arrays
    if (Array.isArray(srcValue)) {
      // save array as is without merging
      return srcValue;
    }

    // a filter expression is replaced as a whole
    if (isJsonLogicNode(objValue) || isJsonLogicNode(srcValue)) {
      return srcValue;
    }

    // handle moemnt objects
    if (moment.isMoment(srcValue)) {
      // save moment object without merging
      return srcValue;
    }

    // handle entity references
    if (isEntityReferenceId(srcValue)) {
      // replace without merging: a reference identifies a *different* entity, so keys from the
      // previous one (id, _displayName) must not survive underneath the new value
      return srcValue;
    }

    // handle JS-enabled settings
    if (isPropertySettingValue(objValue) || isPropertySettingValue(srcValue)) {
      return srcValue;
    }

    // handle objects
    if (typeof objValue === "object" && typeof srcValue === "object" && objValue !== null) {
      // make a copy of merged objects
      return deepMergeValues(objValue, srcValue, action);
    }

    return undefined;
  });
};

export const getValueByPropertyName = <TData, P extends Path<TData>>(data: TData, propertyName: P): PathValue<TData, P> | undefined => {
  if (!isDefined(data) || typeof propertyName !== 'string') {
    return undefined;
  }

  if (propertyName === '')
    return data as PathValue<TData, P>;

  if (typeof (data) !== 'object')
    return undefined;

  const properties = propertyName.split('.');
  let current: unknown = data;

  try {
    for (let i = 0; i < properties.length; i++) {
      const prop = properties[i];

      // Check if current level is accessible
      if (!isDefined(current) || typeof current !== 'object' || isNullOrWhiteSpace(prop)) {
        return undefined;
      }

      // Check if property exists
      if (!(prop in current)) {
        return undefined;
      }

      current = (current as Record<string, unknown>)[prop];
    }
    return current as PathValue<TData, P>;
  } catch (error) {
    // Handle any unexpected errors during property access
    console.warn(`Error accessing property '${propertyName}':`, error);
    return undefined;
  }
};

export const unsafeGetValueByPropertyName = (data: object, propertyName: string): unknown | undefined => {
  return getValueByPropertyName(data, propertyName as Path<object>);
};

export const hasProperty = <T extends object = object>(obj: T, key: string | number | symbol): key is keyof T => {
  return key in obj;
};

type PropertyValueOrUndefined<T extends object, K extends keyof T | string> = K extends keyof T ? T[K] : undefined;
export const safeGetProperty = <T extends object, K extends keyof T | string>(obj: T, key: K): PropertyValueOrUndefined<T, K> => {
  return hasProperty(obj, key)
    ? obj[key] as PropertyValueOrUndefined<T, K>
    : undefined as PropertyValueOrUndefined<T, K>;
};

export const setValueByPropertyName = <TData extends object = object>(data: TData, propertyName: string, value: unknown, makeCopy: boolean = false): TData => {
  const resultData = makeCopy ? { ...data } : data;
  if (!propertyName) return resultData;
  const path = propertyName.split(/\.|\[|\]/g).filter(Boolean);
  const lastPropName = path.length > 0 ? path[path.length - 1] : undefined;
  if (isNullOrWhiteSpace(lastPropName))
    return resultData;

  let prop: object = resultData;
  for (let i = 0; i < path.length - 1; i++) {
    const propName = path[i] as keyof typeof prop;
    const level = prop[propName];
    if (typeof level !== 'object') {
      // create currnet level is missing depending on next index
      prop[propName] = (Number.isNaN(Number(path[i + 1])) ? {} : []) as never;
      prop = prop[propName];
    } else {
      let next: object = level;
      if (makeCopy) {
        next = Array.isArray(level) ? [...level] : { ...(level as object) };
        prop[propName] = next as never;
      }
      prop = next;
    }
  }
  prop[lastPropName as keyof typeof prop] = value as never;
  return resultData;
};

export const deepCopyViaJson = <TValue = unknown>(value: TValue): TValue => {
  if (!isDefined(value))
    return value;

  return JSON.parse(JSON.stringify(value));
};

export const removeUndefinedProps = <T extends object>(value: T): Partial<T> => {
  return cleanDeep(value, { undefinedValues: true });
};

export const pickProps = <T, K extends keyof T>(obj: T, keys: K[]): Pick<T, K> => {
  return keys.reduce((acc, key) => {
    if (obj[key] !== undefined) {
      acc[key] = obj[key];
    }
    return acc;
  }, {} as Pick<T, K>);
};

export const unwrapDraft = <T>(draft: WritableDraft<T>): T => {
  return draft as T;
};

export const getPropertyOrUndefined = <TValue>(obj: object, key: string | null | undefined, converter: (propertyValue: unknown) => TValue | undefined): TValue | undefined => {
  if (!isNullOrWhiteSpace(key) && key in obj) {
    const value = (obj as Record<string, unknown>)[key];
    return value !== undefined ? converter(value) : undefined;
  }
  return undefined;
};

export const getStringPropertyOrUndefined = (obj: object, key: string | null | undefined): string | undefined => {
  return getPropertyOrUndefined<string>(obj, key, (value) => typeof value === "string" ? value : undefined);
};

export const getNumberPropertyOrUndefined = (obj: object, key: string | null | undefined): number | undefined => {
  return getPropertyOrUndefined<number>(obj, key, (value) => typeof value === "number" ? value : undefined);
};

export const getFirstNonEmptyStringPropertyOrUndefined = (obj: object, keys: string[]): string | undefined => {
  for (const key of keys) {
    const value = getStringPropertyOrUndefined(obj, key);
    if (value !== undefined) {
      return value;
    }
  }
  return undefined;
};

export const getDisplayNameOrUndefined = (obj: unknown): string | undefined => typeof (obj) === "object" && isDefined(obj)
  ? getStringPropertyOrUndefined(obj, "_displayName")
  : undefined;

export const getBooleanPropertyOrUndefined = (obj: object, key: string | null | undefined): boolean | undefined => {
  if (!isNullOrWhiteSpace(key) && key in obj) {
    const value = (obj as Record<string, unknown>)[key];
    return typeof value === "boolean" ? value : undefined;
  }
  return undefined;
};

export const getStringEnumOrDefault = <TEnum extends string>(container: object, propertyName: string, validValues: readonly string[], defaultValue?: TEnum | undefined): TEnum | undefined => {
  var value = getStringPropertyOrUndefined(container, propertyName);
  if (isNullOrWhiteSpace(value))
    return defaultValue;

  return validValues.includes(value as TEnum) ? value as TEnum : defaultValue;
};

export const getDatePropertyOrUndefined = <TContainer extends object = object>(obj: TContainer, propertyName: string): Date | undefined => {
  if (propertyName in obj) {
    const value = (obj as Record<string, unknown>)[propertyName];
    return value instanceof Date
      ? value
      : typeof (value) === "string" || typeof (value) === "number"
        ? new Date(value)
        : undefined;
  }
  return undefined;
};

/**
 * Checks if the key is a key of the object
 */
export const isKeyOf = <T extends object>(key: string | keyof T, obj: T): key is keyof T => key in obj;


export const pick = <T, K extends keyof T>(obj: T, keys: K[]): Pick<T, K> => {
  const result = {} as Pick<T, K>;
  for (const key of keys) {
    result[key] = obj[key];
  }
  return result;
};
