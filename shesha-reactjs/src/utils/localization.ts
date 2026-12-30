import { getLocalStorage } from './storage';

import { isNotNullOrWhiteSpace } from '@/utils/nullables';

const LOCALIZATION = 'LOCALIZATION';

/**
 * Sets the localization for the project
 *
 * @param localization - localization
 */

const setLocalization = (localization: string): void => getLocalStorage()?.setItem(LOCALIZATION, localization);
const getLocalization = (): string | undefined => getLocalStorage()?.getItem(LOCALIZATION) ?? undefined;
export const getLocalizationOrDefault = (): string => {
  let localization = getLocalization();
  if (isNotNullOrWhiteSpace(localization))
    return localization;

  if (typeof navigator !== 'undefined') {
    localization = navigator.language;
    setLocalization(localization);
  }
  return localization ?? "en";
};
