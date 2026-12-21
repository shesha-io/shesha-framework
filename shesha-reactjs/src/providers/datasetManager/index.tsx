import { FC, PropsWithChildren, useState } from 'react';
import { createNamedContext } from '@/utils/react';
import { IDatasetManagerFullInstance } from './models';
import { useDatasetManagerOrUndefined, useDatasetManagerRegister } from './hooks';
import { DatasetManagerInstance } from './instance';
import { isDefined } from '@/utils';
import { throwError } from '@/utils/errors';
import { nanoid } from '@/utils/uuid';

export const DatasetManagerContext = createNamedContext<IDatasetManagerFullInstance | undefined>(undefined, "DatasetManagerContext");

const DatasetManagerRegister: FC<PropsWithChildren> = ({ children }) => {
  const manager = useDatasetManagerOrUndefined();
  if (!isDefined(manager)) throwError('DatasetManagerRegister should be inside of DatasetManager');
  useDatasetManagerRegister(manager as IDatasetManagerFullInstance);
  return children;
};

export const DatasetManager: FC<PropsWithChildren> = ({ children }) => {
  const id = nanoid();
  const parent = useDatasetManagerOrUndefined();
  const [instance] = useState<IDatasetManagerFullInstance>(() => new DatasetManagerInstance(id, parent));

  return (
    <DatasetManagerContext.Provider value={instance}>
      <DatasetManagerRegister>
        {children}
      </DatasetManagerRegister>
    </DatasetManagerContext.Provider>
  );
};
