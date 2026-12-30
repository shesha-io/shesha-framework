import { FormFullName, IPersistedFormProps } from '@/providers';
import { CSSProperties } from 'react';
import { ISidebarMenuItem, isSidebarButton, isSidebarGroup } from '@/interfaces/sidebar';
import { normalizeUrl } from './url';
import { isNavigationActionConfiguration } from '@/providers/shaRouting';
import { ConfigurableItemFullName, isConfigurableItemFullName } from '@/interfaces';
import { isNullOrWhiteSpace } from './nullables';

import { isDefined, isNotNullOrWhiteSpace } from '@/utils/nullables';

export type NumberOrString = number | string;

export const getDynamicPath = (formId: ConfigurableItemFullName): string => `/dynamic/${formId.module}/${formId.name}`;

export const getSelectedKeys = (path: string, menuItems: ISidebarMenuItem[]): string[] => {
  // Strip query parameters and hash from the path before normalizing
  const pathWithoutQuery = path.split('?')[0]?.split('#')[0];
  const normalizedPath = normalizeUrl(pathWithoutQuery);
  if (!isNotNullOrWhiteSpace(normalizedPath)) return [];

  const findSelectedItem = (items: ISidebarMenuItem[], parentIds: string[] = []): string[] => {
    for (const item of items) {
      // First, check children recursively (important: do this before checking the item itself)
      if (isSidebarGroup(item) && isDefined(item.childItems) && item.childItems.length > 0) {
        const result = findSelectedItem(item.childItems, [...parentIds, item.id]);
        if (result.length > 0) {
          return result;
        }
      }

      // Then check if this item itself matches
      let itemUrl: string | undefined;

      // Get the URL based on the item type and navigation configuration
      if (isSidebarButton(item) && isNavigationActionConfiguration(item.actionConfiguration)) {
        const navType = item.actionConfiguration.actionArguments?.navigationType;

        if (navType === 'form') {
          // For form navigation, build the dynamic path from formId
          const formId = item.actionConfiguration.actionArguments?.formId;
          if (isConfigurableItemFullName(formId)) {
            itemUrl = getDynamicPath(formId);
          }
        } else if (navType === 'url') {
          // For URL navigation, use the URL directly
          itemUrl = item.actionConfiguration.actionArguments?.url;
        }
      }

      // Strip query parameters and hash from item URL before normalizing
      const itemUrlWithoutQuery = itemUrl?.split('?')[0]?.split('#')[0];
      const normalizedItemUrl = normalizeUrl(itemUrlWithoutQuery);
      if (isNotNullOrWhiteSpace(normalizedItemUrl) && normalizedItemUrl === normalizedPath) {
        // Return all parent IDs plus this item's ID
        return [...parentIds, item.id];
      }
    }
    return [];
  };

  return findSelectedItem(menuItems);
};

export const filterObjFromKeys = <T extends object = object>(value: T, keys: Array<keyof T>): Partial<T> =>
  keys.length > 0
    ? Object.entries(value)
      .filter(([key]) => keys.includes(key as keyof T))
      .reduce((acc, [key, value]) => ({ ...acc, ...{ [key]: value as unknown } }), {})
    : value;


/**
 * Compares two values and returns true if they have changed, else false
 *
 * @param firstVal - the first value
 * @param secondVal - the second value
 */
export const compareValues = (firstVal: NumberOrString, secondVal: NumberOrString): boolean => firstVal !== secondVal;

/**
 * Returns only digits from a given string
 *
 * @param value - a string to extract digits from
 */
export const extractDigitsFromString = (value: string): string => {
  const extracted = typeof value === 'string' && !!value.trim() ? value.match(/\d+/g) : '';

  return Array.isArray(extracted) ? extracted.join('') : '';
};

/**
 * The method returns a safely trimmed string
 *
 * @param value - the string value to trim
 */
export const getSafelyTrimmedString = (value: string = ''): string => {
  if (!value || typeof value !== 'string') return '';

  return value.trim();
};

/**
 * Joins string values, filtering out falsy values
 *
 * @param values values to join
 * @param delimiter delimiter to use to join the values
 * @returns joined string value
 */
export const joinStringValues = (values: string[], delimiter = ' '): string | undefined => {
  return values.filter(Boolean).join(delimiter);
};

type JsonReplacer = (key: string, value: unknown) => unknown;

export const getCircularReplacer = (): JsonReplacer => {
  const seen = new WeakSet();
  return (_key: string, value: unknown): unknown => {
    if (typeof value === 'object' && value !== null) {
      if (seen.has(value)) {
        return undefined;
      }
      seen.add(value);
    }
    return value;
  };
};

export const getValidDefaultBool = (value: unknown, defalutValue: boolean = true): boolean =>
  typeof value === 'boolean' ? value : defalutValue;

export const getPlainValue = <T = object | unknown[]>(value: T): T => {
  try {
    return JSON.parse(JSON.stringify(value, getCircularReplacer()));
  } catch {
    return value;
  }
};

export const getStaticExecuteExpressionParams = (dynamicParam: { [key: string]: unknown }): string => {
  return Object.keys(dynamicParam).reduce((acc, key) => acc ? `${acc}, ${key}` : key, '');
};

type DynamicFunctionWithResult<TResult> = (...args: unknown[]) => TResult;
export const executeExpressionPayload = <TResult, T extends DynamicFunctionWithResult<TResult>>(
  fn: T,
  dynamicParam: Record<string, unknown>,
): TResult => {
  const argList = Object.values(dynamicParam);
  return fn(...argList);
};

export const executeFunction = <TResult = unknown>(expression: string, args: { [key: string]: unknown }): TResult | undefined => {
  try {
    if (isNullOrWhiteSpace(expression))
      return undefined;
    const fn = new Function(getStaticExecuteExpressionParams(args), expression) as DynamicFunctionWithResult<TResult>;
    return executeExpressionPayload(fn, args) as TResult;
  } catch {
    return undefined;
  }
};

export const getUrlKeyParam = (url: string = ''): '?' | '&' => (url.includes('?') ? '&' : '?');

export const removeEmptyArrayValues = <TItem = unknown>(list: TItem[]): TItem[] =>
  Array.isArray(list) && list.length ? list.filter((item) => Boolean(item)) : [];

export const getToolboxComponentsVisibility = (props: IPersistedFormProps, configs: FormFullName[]): boolean =>
  configs.some(({ name: n, module: m }) => props.module === m && props.name === n);

export const convertJsonToCss = (style: CSSProperties | undefined): string | undefined => {
  const css = Object.entries(style ?? ({}))
    .map(([k, v]) => [k.replace(/[A-Z]/g, (match) => `-${match.toLowerCase()}`), v])
    .map(([k, v]) => `${k}:${v}`)
    .join(';');

  return !!css ? `${css};` : undefined;
};

export const convertJsonToCssWithImportant = (style: CSSProperties | undefined): string | undefined => {
  const css = Object.entries(style ?? ({}))
    .map(([k, v]) => [k.replace(/[A-Z]/g, (match) => `-${match.toLowerCase()}`), v])
    .map(([k, v]) => `${k}:${v} !important`)
    .join(';');

  return !!css ? `${css};` : undefined;
};

export { unwrapAbpResponse } from './fetchers';
export * from './metadata/index';
export * from './datatable';
export * from './url';
export { isEntityReferenceId } from './entity';
export * from './nullables';
export * from './array';
