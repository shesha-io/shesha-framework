import { FC, PropsWithChildren, useContext, useRef } from 'react';
import { FormManagerActionsContext, GetFormByIdPayload, GetFormByMarkupPayload, IFormManagerActionsContext } from './contexts';
import { FormLoadingItem, FormsCache, UpToDateForm } from './interfaces';
import { getFormCacheKey } from '@/utils/form';
import { useFormDesignerComponents } from '../form/hooks';
import { useConfigurationItemsLoader } from '../configurationItemsLoader';
import { convertFormMarkupToFlatStructure } from '../form/utils';
import { DEFAULT_FORM_SETTINGS, FormIdentifier, IFormDto, IFormSettings } from '../form/models';
import { useFormById, useFormByMarkup } from './hooks';
import { migrateFormSettings } from '../form/migration/formSettingsMigrations';
import { isNullOrWhiteSpace } from '@/utils';

import { isDefined } from '@/utils/nullables';

/**
 * FormManager. Component responsible for preparation of forms and caching.
 * Make all required preparation of the form markup including upgrade of components and conversion to a flat structure.
 */
export const FormManager: FC<PropsWithChildren> = ({ children }) => {
  const cacheById = useRef<FormsCache>({});
  const cacheByMarkup = useRef<FormsCache>({});
  const designerComponents = useFormDesignerComponents();
  const { getFormAsync } = useConfigurationItemsLoader();

  const getFormByIdAsync = async ({ formId, skipCache }: GetFormByIdPayload): Promise<UpToDateForm> => {
    const formDto = await getFormAsync({ formId, skipCache });

    const markup = formDto.markup ?? [];
    const settings = formDto.settings ?? DEFAULT_FORM_SETTINGS;
    const flatStructure = convertFormMarkupToFlatStructure(markup, settings, designerComponents);

    const result: UpToDateForm = {
      id: formDto.id,
      name: formDto.name,
      module: formDto.module,
      label: formDto.label ?? undefined,
      description: formDto.description ?? undefined,
      access: formDto.access ?? undefined,
      permissions: formDto.permissions ?? undefined,

      flatStructure,
      settings,
      readOnly: formDto.readOnly,
    };

    return result;
  };

  const makeFormByIdLoader = (payload: GetFormByIdPayload): FormLoadingItem => {
    const item: FormLoadingItem = {
      state: 'loading',
      promise: getFormByIdAsync(payload).then((response) => {
        item.state = 'ready';
        item.form = response;
        return response;
      }).catch((error) => {
        item.state = 'error';
        item.error = error;
        throw error;
      }),
    };

    return item;
  };

  const getFormByIdLoader = (payload: GetFormByIdPayload): FormLoadingItem => {
    const cacheKey = getFormCacheKey(payload.formId);

    if (!payload.skipCache && !isNullOrWhiteSpace(cacheKey)) {
      const cachedItem = cacheById.current[cacheKey];
      if (isDefined(cachedItem))
        return cachedItem;
    }

    const item = makeFormByIdLoader(payload);

    if (!isNullOrWhiteSpace(cacheKey))
      cacheById.current[cacheKey] = item;

    return item;
  };

  const clearCache = (formId: FormIdentifier): void => {
    const cacheKey = getFormCacheKey(formId);
    if (!isNullOrWhiteSpace(cacheKey))
      delete cacheById.current[cacheKey];
  };

  const getFormById = (payload: GetFormByIdPayload): Promise<UpToDateForm> => {
    return getFormByIdLoader(payload).promise;
  };

  const getFormByMarkupAsync = ({ markup, formSettings = DEFAULT_FORM_SETTINGS, isSettingsForm: convertToSettings = false }: GetFormByMarkupPayload): Promise<UpToDateForm> => {
    const settings: IFormSettings = convertToSettings
      ? { ...formSettings, isSettingsForm: true }
      : formSettings;

    const dto: IFormDto = {
      markup,
      settings,
      id: '',
      name: '',
      module: '',
      access: null,
      permissions: null,
      readOnly: true,
      label: null,
      description: undefined,
      modelType: null,
    };
    const upToDateForm = migrateFormSettings(dto, designerComponents);
    const flatStructure = convertFormMarkupToFlatStructure(upToDateForm.markup ?? [], upToDateForm.settings, designerComponents);

    const result: UpToDateForm = {
      flatStructure,
      settings: upToDateForm.settings,
      readOnly: true,
    };
    return Promise.resolve(result);
  };

  const makeFormByMarkupLoader = (payload: GetFormByMarkupPayload): FormLoadingItem => {
    const item: FormLoadingItem = {
      state: 'loading',
      promise: getFormByMarkupAsync(payload).then((response) => {
        item.state = 'ready';
        item.form = response;
        return response;
      }).catch((error) => {
        item.state = 'error';
        item.error = error;
        throw error;
      }),
    };

    return item;
  };

  const getFormByMarkupLoader = (payload: GetFormByMarkupPayload): FormLoadingItem => {
    const cacheKey = payload.key;
    if (isNullOrWhiteSpace(cacheKey)) {
      // console.warn('Form markup key is not defined');
      return makeFormByMarkupLoader(payload);
    }

    const cachedItem = cacheByMarkup.current[cacheKey];
    if (isDefined(cachedItem))
      return cachedItem;

    const item = makeFormByMarkupLoader(payload);

    cacheByMarkup.current[cacheKey] = item;

    return item;
  };

  const getFormByMarkup = (payload: GetFormByMarkupPayload): Promise<UpToDateForm> => {
    return getFormByMarkupLoader(payload).promise;
  };

  const actions: IFormManagerActionsContext = {
    getFormById,
    getFormByIdLoader,
    clearCache,
    getFormByMarkup,
    getFormByMarkupLoader,
  };

  return (
    <FormManagerActionsContext.Provider value={actions}>
      {children}
    </FormManagerActionsContext.Provider>
  );
};

const useFormManager = (): IFormManagerActionsContext => {
  const context = useContext(FormManagerActionsContext);

  if (context === undefined) {
    throw new Error('useFormManager must be used within a FormManager');
  }

  return context;
};

export { useFormManager, useFormByMarkup, useFormById };
