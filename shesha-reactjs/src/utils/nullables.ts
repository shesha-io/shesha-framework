
export const isDefined = <T>(value: T | null | undefined): value is NonNullable<T> => {
  return value !== null && value !== undefined;
};

export const getDefault = <T>(value: T | null | undefined, defaultValue: T): T => {
  return isDefined(value)
    ? typeof value === 'string'
      ? value.trim() !== '' ? value : defaultValue
      : value
    : defaultValue;
};

/**
 * Checks if the given string is null or white space.
 * @returns True if the string is null or white space, false otherwise.
 */
export const isNullOrWhiteSpace = (value: string | null | undefined): value is null | undefined => {
  return value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
};

/**
 * Returns the given string if it is not null or white space, otherwise returns undefined.
 * @param value - The string to check.
 * @returns The given string if it is not null or white space, otherwise undefined.
 */
export const undefinedIfNullOrWhiteSpace = (value: string | null | undefined): string | undefined => {
  return isNullOrWhiteSpace(value) ? undefined : value;
};

/**
 * Checks if the given string is not null or white space.
 * @param value - The string to check.
 * @returns True if the string is not null or white space, false otherwise.
 */
export const isNotNullOrWhiteSpace = (value: string | null | undefined): value is string => {
  return !isNullOrWhiteSpace(value);
};

/**
 * Checks if the given value is not null, undefined, an empty string or zero.
 * @returns True if the value is present, false otherwise.
 */
export const isNotEmpty = (value: string | number | null | undefined): value is string | number => {
  return isDefined(value) && value !== '' && value !== 0;
};

/**
 * Returns the first value that is not null, undefined, an empty string or zero.
 * @param values - The values to check.
 * @returns The first non-empty value or undefined if all values are empty.
 */
export const firstNotEmpty = (...values: Array<string | number | null | undefined>): string | number | undefined => {
  return values.find(isNotEmpty);
};

/**
 * Returns the given value if it is not empty (not null, undefined, an empty string or zero), otherwise returns undefined.
 * Useful as the left side of `??` to reproduce `||` semantics for string/number values without re-evaluating the operand.
 */
export const undefinedIfEmpty = <T extends string | number>(value: T | null | undefined): T | undefined => {
  return isNotEmpty(value) ? value : undefined;
};
