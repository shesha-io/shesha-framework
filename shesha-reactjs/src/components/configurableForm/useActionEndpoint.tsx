import { DataTypes } from '@/interfaces/dataTypes';
import { evaluateComplexString, IMatchData, removeZeroWidthCharsFromString } from '@/providers/form/utils';
import { IApiEndpoint, isEntityMetadata, StandardEntityActions } from '@/interfaces/metadata';
import { IFormSettings } from '@/providers/form/models';
import { useMetadataDispatcher } from '@/providers';
import { useCallback, useMemo } from 'react';
import { IEntityTypeIdentifier } from '@/providers/sheshaApplication/publicApi/entities/models';

import { isDefined } from '@/utils/nullables';

interface GetDefaultActionUrlPayload {
  actionName: string;
  modelType: string | IEntityTypeIdentifier;
}
interface GetFormActionUrlPayload {
  actionName: string;
  formSettings: IFormSettings;
  mappings: IMatchData[];
}

export interface IEntityEndpointsEvaluator {
  getDefaultActionUrl: (payload: GetDefaultActionUrlPayload) => Promise<IApiEndpoint | undefined>;
  getFormActionUrl: (payload: GetFormActionUrlPayload) => Promise<IApiEndpoint | undefined>;
}
const getActionUrlFromFormSettings = (formSettings: IFormSettings, actionName: string): IApiEndpoint | undefined => {
  let endpoint: IApiEndpoint | undefined = undefined;
  switch (actionName) {
    case StandardEntityActions.create:
      endpoint = { httpVerb: 'POST', url: formSettings.postUrl ?? "" };
      break;
    case StandardEntityActions.read:
      endpoint = { httpVerb: 'GET', url: formSettings.getUrl ?? "" };
      break;
    case StandardEntityActions.update:
      endpoint = { httpVerb: 'PUT', url: formSettings.putUrl ?? "" };
      break;
    case StandardEntityActions.delete:
      endpoint = { httpVerb: 'DELETE', url: formSettings.deleteUrl ?? "" };
      break;
  }

  if (!isDefined(endpoint))
    return undefined;

  // cleanup the url
  endpoint.url = removeZeroWidthCharsFromString(endpoint.url);
  // don't return endpoint with empty url
  return endpoint.url
    ? endpoint
    : undefined;
};


export const useModelApiHelper = (): IEntityEndpointsEvaluator => {
  const { getMetadata } = useMetadataDispatcher();

  const getDefaultActionUrl = useCallback((payload: GetDefaultActionUrlPayload): Promise<IApiEndpoint | undefined> => {
    if (!Boolean(payload.modelType))
      return Promise.reject('`modelType` is not provided');
    if (!payload.actionName)
      return Promise.reject('`name` is not provided');

    return getMetadata({ dataType: DataTypes.entityReference, modelType: payload.modelType }).then((m) => {
      const endpoint = isEntityMetadata(m)
        ? m.apiEndpoints[payload.actionName]
        : undefined;
      return endpoint;
    });
  }, [getMetadata]);


  const getFormActionUrl = useCallback((payload: GetFormActionUrlPayload): Promise<IApiEndpoint | undefined> => {
    const { formSettings, actionName, mappings } = payload;
    const customEndpoint = getActionUrlFromFormSettings(formSettings, actionName);

    if (isDefined(customEndpoint)) {
      const evaluatedrl = evaluateComplexString(customEndpoint.url, mappings);

      // evaluate value if required
      return Promise.resolve({ ...customEndpoint, url: evaluatedrl });
    } else
      // return defualt endpoint from metadata
      return isDefined(formSettings.modelType)
        ? getDefaultActionUrl({ modelType: formSettings.modelType, actionName: actionName })
        : Promise.resolve(undefined);
  }, [getDefaultActionUrl]);

  const result = useMemo<IEntityEndpointsEvaluator>(() => ({
    getDefaultActionUrl,
    getFormActionUrl,
  }), [getDefaultActionUrl, getFormActionUrl]);
  return result;
};
