import { FC } from 'react';
import { IQueryBuilderComponentPropsUnwrapped } from './interfaces';
import { QueryBuilderRenderer } from './queryBuilderRenderer';
import { QueryBuilderWithModelType } from './queryBuilderWithModelType';
import { useQueryBuilderOrUndefined } from '@/providers';
import { isEntityTypeIdEmpty } from '@/providers/metadataDispatcher/entities/utils';

import { isDefined } from '@/utils/nullables';

export const QueryBuilder: FC<IQueryBuilderComponentPropsUnwrapped> = (props) => {
  const queryBuilder = useQueryBuilderOrUndefined();

  return isEntityTypeIdEmpty(props.modelType) && isDefined(queryBuilder) ? (
    <QueryBuilderRenderer {...props} />
  ) : (
    <QueryBuilderWithModelType modelType={props.modelType}>
      <QueryBuilderRenderer {...props} />
    </QueryBuilderWithModelType>
  );
};
