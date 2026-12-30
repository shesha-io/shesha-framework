import { FC, PropsWithChildren, useCallback, useContext, useEffect, useState } from 'react';
import { SheshaCommonContexts } from '../../dataContextManager/models';
import DataContextBinder from '@/providers/dataContextProvider/dataContextBinder';
import { ApplicationApi, IApplicationApi } from '../publicApi/applicationApi';
import { useApplicationContextMetadata } from '../publicApi/metadata';
import { useHttpClient } from '../publicApi/http/hooks';
import { useAuthOrUndefined, useShaRouting } from '@/providers';
import { IUserProfileInfo } from '../publicApi/currentUser/api';
import { useCacheProvider } from '@/hooks/useCache';
import { useEntityMetadataFetcher } from '@/providers/metadataDispatcher/entities/provider';
import { useMetadataDispatcher } from '@/providers/metadataDispatcher/provider';
import { IMetadataBuilder, IObjectMetadataBuilder } from '@/utils/metadata/metadataBuilder';
import { createNamedContext } from '@/utils/react';
import { useFormBuilderFactory } from '@/form-factory/hooks';
import { useDataContextManagerActionsOrUndefined } from '@/providers/dataContextManager/hooks';

import { isDefined } from '@/utils/nullables';

export interface ApplicationPluginRegistration {
  name: string;
  buildMetadata: (apiBuilder: IObjectMetadataBuilder, metadataBuilder: IMetadataBuilder) => void;
  data: unknown;
}

interface IApplicationActionsContext {
  registerPlugin: (plugin: ApplicationPluginRegistration) => void;
  unregisterPlugin: (pluginName: string) => void;
  getPlugin: (pluginName: string) => ApplicationPluginRegistration | undefined;
}
const ApplicationActionsContext = createNamedContext<IApplicationActionsContext | undefined>(
  undefined,
  'ApplicationActionsContext',
);
const ApplicationPublicApiContext = createNamedContext<IApplicationApi | undefined>(
  undefined,
  'ApplicationPublicApiContext',
);

export const ApplicationDataProvider: FC<PropsWithChildren> = ({ children }) => {
  const [plugins, setPlugins] = useState<ApplicationPluginRegistration[]>([]);
  const httpClient = useHttpClient();
  const cacheProvider = useCacheProvider();
  const metadataFetcher = useEntityMetadataFetcher();
  const metadataDispatcher = useMetadataDispatcher();
  const dcm = useDataContextManagerActionsOrUndefined();
  const shaRouter = useShaRouting();
  const fbf = useFormBuilderFactory();

  // inject fields from plugins
  const [contextData] = useState<IApplicationApi>(() => {
    const appContext = dcm?.getNearestDataContext(SheshaCommonContexts.AppContext, 'app');
    return new ApplicationApi(httpClient, cacheProvider, metadataFetcher, shaRouter, metadataDispatcher, appContext, fbf);
  });

  const { loginInfo } = useAuthOrUndefined() ?? {};
  useEffect(() => {
    const profile: IUserProfileInfo | undefined = isDefined(loginInfo)
      ? {
        id: loginInfo.id.toString(),
        userName: loginInfo.userName,
        firstName: loginInfo.firstName,
        lastName: loginInfo.lastName,
        personId: loginInfo.personId,
      }
      : undefined;

    contextData.user.setProfileInfo(profile);
    contextData.user.setGrantedPermissions(loginInfo?.grantedPermissions ?? []);
  }, [loginInfo, contextData.user]);

  const registerPlugin = useCallback(
    (plugin: ApplicationPluginRegistration) => {
      setPlugins((p) => [...p, plugin]);
      // register property
      contextData.addPlugin({ name: plugin.name, data: plugin.data });
    },
    [contextData, setPlugins],
  );

  const unregisterPlugin = useCallback(
    (pluginName: string) => {
      setPlugins((p) => p.filter((p) => p.name !== pluginName));
    },
    [setPlugins],
  );

  const contextMetadata = useApplicationContextMetadata({ plugins }); // inject meta from plugins

  const getPlugin = (name: string): ApplicationPluginRegistration | undefined => {
    return plugins.find((p) => p.name === name);
  };

  return (
    <ApplicationActionsContext.Provider value={{ registerPlugin, unregisterPlugin, getPlugin }}>
      <ApplicationPublicApiContext.Provider value={contextData}>
        <DataContextBinder
          id={SheshaCommonContexts.ApplicationContext}
          name={SheshaCommonContexts.ApplicationContext}
          description="Application context"
          type="root"
          metadata={contextMetadata}
          data={contextData}
        >
          {children}
        </DataContextBinder>
      </ApplicationPublicApiContext.Provider>
    </ApplicationActionsContext.Provider>
  );
};

const useApplicationActions = (): IApplicationActionsContext => {
  const context = useContext(ApplicationActionsContext);

  if (context === undefined) {
    throw new Error('useApplicationActions must be used within a ApplicationActionsContext');
  }

  return context;
};

export const useApplicationPlugin = (plugin: ApplicationPluginRegistration): void => {
  const { registerPlugin, unregisterPlugin } = useApplicationActions();
  useEffect(() => {
    registerPlugin(plugin);

    return () => {
      unregisterPlugin(plugin.name);
    };
  }, [registerPlugin, unregisterPlugin, plugin, plugin.name]);
};

export const usePublicApplicationApi = (): IApplicationApi => {
  var context = useContext(ApplicationPublicApiContext);
  if (context === undefined) {
    throw new Error('usePublicApplicationApi must be used within a ApplicationDataProvider');
  }
  return context;
};
