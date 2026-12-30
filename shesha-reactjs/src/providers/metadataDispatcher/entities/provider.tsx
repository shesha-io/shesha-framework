import { useCacheProvider } from '@/hooks/useCache';
import { useHttpClient } from '@/providers/sheshaApplication/publicApi';
import { FC, PropsWithChildren, useContext, useState } from 'react';
import { EntityMetadataFetcher } from './entityMetadataFetcher';
import { IEntityMetadataFetcher } from './models';
import { createNamedContext } from '@/utils/react';
import { useConfigurationItemsLoader } from '@/providers/configurationItemsLoader';

import { isDefined } from '@/utils/nullables';

const EntityMetadataFetcherContext = createNamedContext<IEntityMetadataFetcher | undefined>(undefined, "EntityMetadataFetcherContext");

export const EntityMetadataFetcherProvider: FC<PropsWithChildren> = ({ children }) => {
  const httpClient = useHttpClient();
  const cacheProvider = useCacheProvider();
  const configurationItemsLoader = useConfigurationItemsLoader();
  const [fetcher] = useState(() => new EntityMetadataFetcher(configurationItemsLoader, httpClient, cacheProvider));

  return (
    <EntityMetadataFetcherContext.Provider value={fetcher}>
      {children}
    </EntityMetadataFetcherContext.Provider>
  );
};

export const useEntityMetadataFetcher = (): IEntityMetadataFetcher => {
  const context = useContext(EntityMetadataFetcherContext);
  if (!isDefined(context)) {
    throw new Error('useEntityMetadataFetcher must be used within a EntityMetadataFetcherProvider');
  }

  return context;
};
