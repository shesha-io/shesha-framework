import { IDictionary } from '@/interfaces';
import { ICache, ICacheProvider } from '@/providers/metadataDispatcher/entities/models';
import localForage from 'localforage';
import { useMemo, useRef, useState } from 'react';

import { isDefined } from '@/utils/nullables';

type LocalForage = ReturnType<typeof localForage.createInstance>;
type StoragesDictionary = IDictionary<LocalForage>;

export const useCache = (name: string): ICache => {
  const storage = useMemo(() => {
    return localForage.createInstance({ name });
  }, [name]);

  return storage;
};

export const useCacheProvider = (): ICacheProvider => {
  const storages = useRef<StoragesDictionary>({});

  const [provider] = useState<ICacheProvider>(() => {
    const getCache = (name: string): ICache => {
      if (!isDefined(storages.current[name])) {
        storages.current[name] = localForage.createInstance({ name: name });
      }

      return storages.current[name];
    };
    return { getCache } as ICacheProvider;
  });

  return provider;
};
