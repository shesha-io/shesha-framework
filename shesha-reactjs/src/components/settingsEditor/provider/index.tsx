import { UpdateSettingValueInput } from '@/apis/settings';
import useThunkReducer from '@/hooks/thunkReducer';
import { useEffectOnce } from '@/hooks/useEffectOnce';
import { extractAjaxResponse, IAjaxResponse, isAjaxSuccessResponse } from '@/interfaces/ajaxResponse';
import { GetAllResponse, IGenericGetAllPayload } from '@/interfaces/gql';
import { useHttpClient, useTheme } from '@/providers';
import { useSettingsOrUndefined } from '@/providers/settings';
import { GENERIC_ENTITIES_ENDPOINT } from '@/shesha-constants';
import { buildUrl } from '@/utils';
import { makeErrorWithMessage, throwError } from '@/utils/errors';
import { isNullOrWhiteSpace } from '@/utils/nullables';
import { FC, PropsWithChildren, useCallback, useContext, useEffect } from 'react';
import {
  fetchApplicationsErrorAction,
  fetchApplicationsSuccessAction,
  fetchConfigurationsAction,
  fetchConfigurationsErrorAction,
  fetchConfigurationsSuccessAction,
  selectApplicationAction,
  selectSettingAction,
  setEditorBridgeAction,
  setEditorModeAction,
  setSaveStatusAction,
} from './actions';
import {
  IEditorBridge,
  ISettingsEditorContext,
  ISettingsEditorStateContext,
  SETTINGS_EDITOR_STATE_CONTEXT_INITIAL_STATE,
  SettingsEditorContext,
} from './contexts';
import {
  FrontEndApplicationDto,
  IFrontEndApplication,
  ISettingConfiguration,
  ISettingIdentifier,
  SettingValue,
} from './models';
import { settingsEditorReducer } from './reducer';

const getListFetcherQueryParams = (maxResultCount: number | undefined): IGenericGetAllPayload => {
  return {
    skipCount: 0,
    maxResultCount: maxResultCount ?? -1,
    entityType: 'Shesha.Domain.SettingConfiguration',
    properties:
      'id category dataType editorFormModule editorFormName isClientSpecific isUserSpecific name, module { id name }, label, description',
    quickSearch: undefined,
    sorting: 'module.name, name',
  };
};
interface SettingConfigurationDto {
  id: string;
  category?: string;
  dataType: string;
  editorFormModule?: string;
  editorFormName?: string;
  isClientSpecific: boolean;
  isUserSpecific?: boolean;
  name: string;
  label?: string;
  description?: string;
  module?: {
    id: string;
    name: string;
  };
}

const SettingsEditorProvider: FC<PropsWithChildren> = ({ children }) => {
  const initial: ISettingsEditorStateContext = {
    ...SETTINGS_EDITOR_STATE_CONTEXT_INITIAL_STATE,
  };
  const httpClient = useHttpClient();
  const settingsClient = useSettingsOrUndefined();
  const [state, dispatch] = useThunkReducer(settingsEditorReducer, initial);

  const { resetToApplicationTheme } = useTheme();
  useEffect(() => {
    resetToApplicationTheme();
    // TODO V1: review dependencies
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.applications, state.settingSelection]);

  const fetchConfigurations = (): void => {
    dispatch(fetchConfigurationsAction());

    const url = buildUrl<IGenericGetAllPayload>(`${GENERIC_ENTITIES_ENDPOINT}/GetAll`, getListFetcherQueryParams(1000));
    httpClient.get<IAjaxResponse<GetAllResponse<SettingConfigurationDto>>>(url)
      .then((response) => {
        const responseData = extractAjaxResponse(response.data);
        const settingConfigurations = responseData.items.map<ISettingConfiguration>((item) => {
          return {
            id: item.id,
            name: item.name,
            dataType: item.dataType,
            label: item.label,
            description: item.description,
            category: item.category,
            module: item.module?.name,
            editorForm: item.editorFormName && !isNullOrWhiteSpace(item.editorFormName) && !isNullOrWhiteSpace(item.editorFormModule)
              ? { name: item.editorFormName, module: item.editorFormModule }
              : undefined,
            isClientSpecific: item.isClientSpecific,
            isUserSpecific: item.isUserSpecific === true,
          } satisfies ISettingConfiguration;
        });

        dispatch(fetchConfigurationsSuccessAction({ settingConfigurations }));
      })
      .catch((error) => {
        dispatch(fetchConfigurationsErrorAction({ error: makeErrorWithMessage(error, "Failed to fetch configurations") }));
      });

    // fetch applications
    const appsUrl = buildUrl<IGenericGetAllPayload>(`${GENERIC_ENTITIES_ENDPOINT}/GetAll`, {
      skipCount: 0,
      maxResultCount: -1,
      entityType: 'Shesha.Domain.FrontEndApp',
      properties: 'id name appKey description',
      quickSearch: undefined,
      sorting: '',
    });
    httpClient.get<IAjaxResponse<GetAllResponse<FrontEndApplicationDto>>>(appsUrl)
      .then((response) => {
        const responseData = extractAjaxResponse(response.data);
        dispatch(fetchApplicationsSuccessAction({ applications: responseData.items }));
      })
      .catch((error) => {
        dispatch(fetchApplicationsErrorAction({ error: makeErrorWithMessage(error, "Failed to fetch applications") }));
      });
  };

  useEffectOnce(() => {
    fetchConfigurations();
  });

  const selectSetting = useCallback((setting: ISettingConfiguration, app: IFrontEndApplication | undefined): void => {
    state.editorBridge?.cancel();
    dispatch(selectSettingAction({ setting, app }));
    dispatch(setEditorModeAction('edit'));
  }, [dispatch, state.editorBridge]);

  const selectApplication = useCallback((app: IFrontEndApplication | undefined): void => {
    dispatch(selectApplicationAction({ app }));
  }, [dispatch]);

  const saveSetting = useCallback((): Promise<void> => {
    if (!state.editorBridge) return Promise.reject('Setting editor not available');

    dispatch(setSaveStatusAction('saving'));
    return state.editorBridge.save().then(() => {
      dispatch(setSaveStatusAction('success'));
    }).catch(() => {
      dispatch(setSaveStatusAction('error'));
    });
  }, [dispatch, state.editorBridge]);

  const startEditSetting = useCallback((): void => {
    dispatch(setSaveStatusAction('none'));
    dispatch(setEditorModeAction('edit'));
  }, [dispatch]);

  const cancelEditSetting = useCallback((): void => {
    state.editorBridge?.cancel();
    dispatch(setSaveStatusAction('canceled'));
  }, [dispatch, state.editorBridge]);

  /**
   * Returns the configuration of a user-specific setting, or undefined for any other setting.
   * A user-specific setting must be read and saved for the current user: Settings/GetValue and Settings/UpdateValue
   * work with the application-level value, which is never used for a user-specific setting.
   */
  const getUserSpecificConfiguration = useCallback((settingId: ISettingIdentifier): ISettingConfiguration | undefined => {
    const configuration = state.settingConfigurations.find((c) => c.name === settingId.name && (c.module ?? null) === (settingId.module ?? null));
    return configuration?.isUserSpecific === true ? configuration : undefined;
  }, [state.settingConfigurations]);

  const fetchSettingValue = useCallback((settingId: ISettingIdentifier): Promise<SettingValue> => {
    const userSpecificConfiguration = getUserSpecificConfiguration(settingId);
    const request = userSpecificConfiguration
      ? httpClient.post<IAjaxResponse<SettingValue>>(`/api/services/app/Settings/GetUserValue`, {
        name: settingId.name,
        module: settingId.module ?? null,
        appKey: settingId.appKey ?? null,
        datatype: userSpecificConfiguration.dataType,
      })
      : httpClient.get<IAjaxResponse<SettingValue>>(buildUrl(`/api/services/app/Settings/GetValue`, { name: settingId.name, module: settingId.module, appKey: settingId.appKey }));
    return request
      .then((response) => {
        return isAjaxSuccessResponse(response.data)
          ? response.data.result
          : undefined;
      })
      .catch((error) => {
        console.error(error);
      });
  }, [httpClient, getUserSpecificConfiguration]);

  const saveSettingValue = useCallback((settingId: ISettingIdentifier, value: SettingValue): Promise<void> => {
    dispatch(setSaveStatusAction('saving'));
    const userSpecificConfiguration = getUserSpecificConfiguration(settingId);
    const request = userSpecificConfiguration
      ? httpClient.post<IAjaxResponse<void>>(`/api/services/app/Settings/UpdateUserValue`, {
        name: settingId.name,
        module: settingId.module ?? null,
        appKey: settingId.appKey ?? null,
        datatype: userSpecificConfiguration.dataType,
        value: value,
      })
      : httpClient.post<IAjaxResponse<void>, UpdateSettingValueInput>(`/api/services/app/Settings/UpdateValue`, {
        name: settingId.name,
        module: settingId.module ?? null,
        appKey: settingId.appKey ?? null,
        value: value,
      });
    return request
      .then((response) => {
        extractAjaxResponse(response.data);
        dispatch(setSaveStatusAction('success'));
        // Drop the cached value so consumers (e.g. the idle timer reading security settings)
        // pick up the change without a full page reload
        // Module-less settings are identified by an empty module (see SettingsClient.getSetting)
        if (!isNullOrWhiteSpace(settingId.name))
          settingsClient?.invalidateSetting({ module: settingId.module ?? '', name: settingId.name });
      })
      .catch((error) => {
        dispatch(setSaveStatusAction('error'));
        console.error(error);
        // rethrow so that the caller (saveSetting) keeps the error status instead of reporting success
        throw error;
      });
  }, [dispatch, httpClient, settingsClient, getUserSpecificConfiguration]);

  const setEditor = useCallback((editorBridge: IEditorBridge): void => {
    dispatch(setEditorBridgeAction(editorBridge));
  }, [dispatch]);

  const contextValue: ISettingsEditorContext = {
    ...state,
    selectApplication,
    selectSetting,
    saveSetting,
    startEditSetting,
    cancelEditSetting,

    fetchSettingValue,
    saveSettingValue,
    setEditor,
  };

  return <SettingsEditorContext.Provider value={contextValue}>{children}</SettingsEditorContext.Provider>;
};

const useSettingsEditorOrUndefined = (): ISettingsEditorContext | undefined => useContext(SettingsEditorContext);

const useSettingsEditor = (): ISettingsEditorContext => useSettingsEditorOrUndefined() ?? throwError("useSettingsEditor must be used within a SettingsEditorContext");

export { SettingsEditorProvider, useSettingsEditor, useSettingsEditorOrUndefined };

