import { useGet, usePrevious } from '@/hooks';
import { convertDotNotationPropertiesToGraphQL } from '@/providers/form/utils';
import { useEffect, useMemo, useRef, useState } from 'react';
import { EntityData, IAbpWrappedGetEntityListResponse, IGenericGetAllPayload } from '@/interfaces/gql';
import { GENERIC_ENTITIES_ENDPOINT } from '@/shesha-constants';
import { getEntityFilterByIds } from './graphQl';
import isEqual from 'lodash/isEqual';
import { IEntityTypeIdentifier } from '@/providers/sheshaApplication/publicApi/entities/models';
import { getEntityTypeIdentifierQueryParams } from '@/providers/metadataDispatcher/entities/utils';
import { isNullOrWhiteSpace } from './nullables';
import { getIdOrUndefined } from './entity';

import { isDefined, undefinedIfEmpty } from '@/utils/nullables';

interface AutocompleteReturn {
  data: EntityData[];
  error: unknown;
  search: (term: string) => void;
  loading: boolean;
}

type AutocompleteValueType = string | string[] | object | object[];

export interface IAutocompleteProps {
  entityType: string | IEntityTypeIdentifier | undefined;
  filter?: string | undefined;
  maxResultCount?: number | undefined;
  displayProperty?: string | undefined;
  value?: AutocompleteValueType | undefined;
}

const buildFilterById = (value: AutocompleteValueType | undefined): string | undefined => {
  if (!isDefined(value)) return undefined;

  const ids = (Array.isArray(value) ? value : [value]).map<string | undefined>((val) => {
    return typeof val === 'string'
      ? val
      : getIdOrUndefined(val);
  }).filter((x) => !isNullOrWhiteSpace(x));

  return getEntityFilterByIds(ids);
};

const autocompleteValueIsEmpty = (value: AutocompleteValueType | undefined | null): boolean => {
  return Array.isArray(value) ? value.length === 0 : !Boolean(value);
};

/**
 * Generic entities autocomplete
 */
export const useEntityAutocomplete = (props: IAutocompleteProps): AutocompleteReturn => {
  const previousQueryParams = useRef<IGenericGetAllPayload>(undefined);
  const displayProperty = undefinedIfEmpty(props.displayProperty) ?? ('_displayName');

  const [searchIsValid, setSearchIsValid] = useState<boolean>(false);

  const properties = convertDotNotationPropertiesToGraphQL(['id', displayProperty]);
  const getListFetcherQueryParams = (term: string): IGenericGetAllPayload => {
    return {
      skipCount: 0,
      maxResultCount: props.maxResultCount ?? 10,
      properties: properties,
      quickSearch: term,
      filter: props.filter,
      sorting: displayProperty,
      ...getEntityTypeIdentifierQueryParams(props.entityType),
    };
  };

  // current value can be already loaded as part of list! check it and skip fetching

  const getValuePayload: IGenericGetAllPayload = {
    skipCount: 0,
    maxResultCount: 1000,
    properties: properties,
    sorting: displayProperty,
    filter: buildFilterById(props.value),
    ...getEntityTypeIdentifierQueryParams(props.entityType),
  };
  const valueFetcher = useGet<IAbpWrappedGetEntityListResponse, unknown, IGenericGetAllPayload>(
    `${GENERIC_ENTITIES_ENDPOINT}/GetAll`,
    {
      lazy: autocompleteValueIsEmpty(props.value),
      queryParams: getValuePayload,
    },
  );


  const listFetcher = useGet<IAbpWrappedGetEntityListResponse, unknown, IGenericGetAllPayload>(
    `${GENERIC_ENTITIES_ENDPOINT}/GetAll`,
    {
      lazy: true,
    },
  );

  const search = (term: string): void => {
    const queryParams = getListFetcherQueryParams(term);
    if (isEqual(queryParams, previousQueryParams.current))
      return;

    setSearchIsValid(false);
    previousQueryParams.current = queryParams;
    listFetcher.refetch({ queryParams })
      .then(() => {
        setSearchIsValid(true);
      })
      .catch((error) => {
        console.error('Failed to fetch autocomplete list', error);
      });
  };

  const listItems = listFetcher.data?.result?.items;
  const valueItems = valueFetcher.data?.result?.items;

  const prevValue = usePrevious(props.value);
  useEffect(() => {
    // if value has cleared and we still have valid search results - invalidate them
    if (autocompleteValueIsEmpty(props.value) && !autocompleteValueIsEmpty(prevValue) && searchIsValid) {
      setSearchIsValid(false);
    }
  }, [props.value, prevValue, searchIsValid]);

  const allItems = useMemo(() => {
    const result = listItems ?? [];

    if (isDefined(valueItems) && isDefined(props.value)) {
      valueItems.forEach((i) => {
        if (result.findIndex((fi) => fi.id === i.id) === -1) result.push(i);
      });
    }

    return result;
  }, [listItems, valueItems, props.value]);

  return {
    data: allItems,
    error: listFetcher.error ?? valueFetcher.error,
    search,
    loading: listFetcher.loading || valueFetcher.loading,
  };
};
