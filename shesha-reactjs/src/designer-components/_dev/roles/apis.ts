import useSWR, { SWRResponse } from "swr";
import { RoleScopeParameterModel } from "./interfaces";
import { HttpClientApi, useHttpClient } from "@/providers";
import { useCallback } from "react";
import { extractAjaxResponse, IAjaxResponse } from "@/interfaces";
import { buildUrl } from "@/utils";
import camelcase from "camelcase";

const URLS = {
  GET_AVAILABLE_PARAMS: "/api/services/app/ShaRole/GetAvailableScopeParameters",
};

const fetchRoleParamsAsync = async (httpClient: HttpClientApi, payload: { id: string }): Promise<RoleScopeParameterModel[]> => {
  const url = buildUrl(URLS.GET_AVAILABLE_PARAMS, payload);
  const response = await httpClient.get<IAjaxResponse<RoleScopeParameterModel[]>>(url);
  return extractAjaxResponse(response.data, "Failed to load role parameters");
};

export const useAvailableRoleParams = (id: string): SWRResponse<RoleScopeParameterModel[], Error> => {
  const httpClient = useHttpClient();

  const fetcher = useCallback(async (id: string): Promise<RoleScopeParameterModel[]> => {
    const result = await fetchRoleParamsAsync(httpClient, { id });
    const paramsWithBinding = result.map((p) => ({ ...p, bindingName: camelcase(p.name) }));
    return paramsWithBinding;
  }, [httpClient]);

  return useSWR(id, fetcher, { refreshInterval: 0, revalidateOnFocus: false });
};
