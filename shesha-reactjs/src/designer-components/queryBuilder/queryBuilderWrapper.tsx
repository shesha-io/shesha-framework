import { FC, PropsWithChildren } from 'react';
import { QueryBuilderProvider, useMetadataOrUndefined } from '@/providers';

import { isDefined } from '@/utils/nullables';

export const QueryBuilderWrapper: FC<PropsWithChildren> = ({ children }) => {
  const metadata = useMetadataOrUndefined()?.metadata;
  return isDefined(metadata)
    ? (
      <QueryBuilderProvider id="QueryBuilderWrapper" metadata={metadata}>
        {children}
      </QueryBuilderProvider>
    )
    : undefined;
};
