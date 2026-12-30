import { HttpClientApi, useHttpClient } from "@/providers/sheshaApplication/publicApi";
import { FormDataSubmitPayload, GqlSubmitterSettings, IFormDataSubmitter, isGqlSubmitterSettings, SubmitCaller } from "./interfaces";
import { useState } from "react";
import { IAjaxResponse, IApiEndpoint, IFormSettings, IToolboxComponents } from "@/interfaces";
import { isApiEndpoint, StandardEntityActions } from "@/interfaces/metadata";
import { IEntityEndpointsEvaluator, useModelApiHelper } from "@/components/configurableForm/useActionEndpoint";
import { getQueryParams, getUrlWithoutQueryParams } from "@/utils/url";
import qs from "qs";
import { unwrapAxiosCall } from "@/providers/sheshaApplication/publicApi/http/httpUtils";
import { unwrapAbpResponse } from "@/utils/fetchers";
import { HttpResponse } from "@/publicJsApis/apis/httpClient";
import { addFormFieldsList, hasFiles, jsonToFormData, removeGhostKeys } from "@/utils/form";
import { useFormDesignerComponents } from "../hooks";
import { addDelayedUpdateProperty } from "@/providers/delayedUpdateProvider";
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';
import { getIdOrUndefined } from "@/utils/entity";
import { isNonEmptyArray } from "@/utils/array";

interface GqlSubmitterArguments {
  httpClient: HttpClientApi;
  endpointsEvaluator: IEntityEndpointsEvaluator;
  toolboxComponents: IToolboxComponents;
}

class GqlSubmitter implements IFormDataSubmitter {
  #httpClient: HttpClientApi;

  #endpointsEvaluator: IEntityEndpointsEvaluator;

  constructor(args: GqlSubmitterArguments) {
    this.#httpClient = args.httpClient;
    this.#endpointsEvaluator = args.endpointsEvaluator;
  }

  #getGqlSettings = (formSettings: IFormSettings): GqlSubmitterSettings => {
    const { dataSubmittersSettings = {} } = formSettings;
    const submitterSettings = dataSubmittersSettings['gql'];
    return isGqlSubmitterSettings(submitterSettings) ? submitterSettings : { endpointType: 'default' };
  };

  prepareDataForSubmit = async <Values extends object = object>(payload: FormDataSubmitPayload<Values>): Promise<Values> => {
    const { formSettings, data, antdForm, getDelayedUpdates } = payload;
    const settings = this.#getGqlSettings(formSettings);

    const postData = removeGhostKeys({ ...data });

    const postDataAfterPreparation = isDefined(payload.onPrepareSubmitData)
      ? await payload.onPrepareSubmitData({ data: postData })
      : postData;

    // handle formFields
    const postDataWithServiceFields = settings.excludeFormFields === true
      ? postDataAfterPreparation
      : addFormFieldsList({}, postDataAfterPreparation, antdForm);

    // handle delayed updates
    if (isDefined(getDelayedUpdates)) {
      const delayedUpdates = getDelayedUpdates();
      if (isNonEmptyArray(delayedUpdates))
        addDelayedUpdateProperty(postDataWithServiceFields, delayedUpdates);
    }

    const postDataFinal = hasFiles(postDataWithServiceFields)
      ? jsonToFormData(postDataWithServiceFields)
      : postDataWithServiceFields;

    return postDataFinal as Values;
  };

  #getHttpCaller = (endpoint: IApiEndpoint): SubmitCaller => {
    const normalizedVerb = !isNullOrWhiteSpace(endpoint.httpVerb)
      ? endpoint.httpVerb.trim().toLowerCase()
      : "";

    // TResponse extends any, TData extends any
    const unwrapHttpCall = <TData extends object, TResponse extends TData | IAjaxResponse<TData>>(promise: Promise<HttpResponse<TResponse>>): Promise<TData | TResponse> => {
      const axiosUnwrapped = unwrapAxiosCall(promise);
      return axiosUnwrapped.then((response) => unwrapAbpResponse<TData, TResponse>(response));
    };

    switch (normalizedVerb) {
      case "post":
        return (data) => {
          return unwrapHttpCall(this.#httpClient.post(endpoint.url, data));
        };
      case "put":
        return (data) => {
          return unwrapHttpCall(this.#httpClient.put(endpoint.url, data));
        };
      case "delete":
        return (data) => {
          const urlWithoutQuery = getUrlWithoutQueryParams(endpoint.url);
          const queryParams = getQueryParams(endpoint.url);
          const queryStringData = { ...queryParams, ...data };
          const finalUrl = `${urlWithoutQuery}?${qs.stringify(queryStringData, { allowDots: true })}`;

          return unwrapHttpCall(this.#httpClient.delete(finalUrl));
        };
      default:
        throw new Error(`Unsupported http verb: ${normalizedVerb}`);
    }
  };

  getEndpointAsync = async <Values extends object = object>(payload: FormDataSubmitPayload<Values>, entityAction: StandardEntityActions): Promise<IApiEndpoint | undefined> => {
    const { formSettings } = payload;
    const gqlSettings = this.#getGqlSettings(formSettings);
    const { endpointType, staticEndpoint, dynamicEndpoint } = gqlSettings;

    switch (endpointType) {
      case 'default': {
        return await this.#endpointsEvaluator.getFormActionUrl({ actionName: entityAction, formSettings: formSettings, mappings: [] });
      }
      case 'static': {
        return staticEndpoint;
      }
      case 'dynamic': {
        if (isNullOrWhiteSpace(dynamicEndpoint))
          return undefined;
        const dynamicEvaluated = await payload.expressionExecuter(dynamicEndpoint, { data: payload.data });
        return isApiEndpoint(dynamicEvaluated) ? dynamicEvaluated : undefined;
      }
      default:
        return undefined;
    }
  };

  submitAsync = async <Values extends object = object>(payload: FormDataSubmitPayload<Values>): Promise<unknown> => {
    const data = await this.prepareDataForSubmit(payload);

    const { onBeforeSubmit, onSubmitSuccess, onSubmitFailed, customSubmitCaller } = payload;

    if (isDefined(onBeforeSubmit))
      await onBeforeSubmit({ data: removeGhostKeys<Values>(data) });

    const getDefaultSubmitCaller = async (): Promise<SubmitCaller> => {
      const id = getIdOrUndefined(data);
      const entityAction = !isNullOrWhiteSpace(id)
        ? StandardEntityActions.update
        : StandardEntityActions.create;
      const endpoint = await this.getEndpointAsync(payload, entityAction);
      if (!isDefined(endpoint))
        throw new Error('Endpoint is not defined');
      return this.#getHttpCaller(endpoint);
    };

    const submitCaller = customSubmitCaller ?? await getDefaultSubmitCaller();

    try {
      const response = await submitCaller(data);

      if (isDefined(onSubmitSuccess))
        await onSubmitSuccess();

      return response;
    } catch (error) {
      if (isDefined(onSubmitFailed))
        await onSubmitFailed();
      throw error;
    }
  };
}

export const useGqlSubmitter = <Values extends object = object>(): IFormDataSubmitter<Values> => {
  const httpClient = useHttpClient();
  const endpointsEvaluator = useModelApiHelper();
  const toolboxComponents = useFormDesignerComponents();

  const [loader] = useState<IFormDataSubmitter<Values>>(() => {
    return new GqlSubmitter({
      httpClient: httpClient,
      endpointsEvaluator: endpointsEvaluator,
      toolboxComponents: toolboxComponents,
    });
  });
  return loader;
};
