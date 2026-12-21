import { FC } from 'react';
import * as React from 'react';
import { SearchProps } from 'antd/lib/input';
import GlobalTableFilterBase from '@/components/globalTableFilterBase';
import { useDataset } from '@/providers/datasetManager/hooks';
import { isDefined } from '@/utils';

export interface IGlobalTableFilterProps {
  datasetId?: string | undefined;
  searchProps?: SearchProps | undefined;
  style?: React.CSSProperties | undefined;
}

export const GlobalTableFilter: FC<IGlobalTableFilterProps> = ({ datasetId, searchProps, style }) => {
  const store = useDataset(datasetId);

  if (!isDefined(store)) return <></>;

  const { changeQuickSearch, quickSearch, performQuickSearch } = store;
  const srcProps: SearchProps = { allowClear: true, ...searchProps };
  return (
    <GlobalTableFilterBase
      style={style}
      searchProps={srcProps}
      changeQuickSearch={changeQuickSearch}
      performQuickSearch={performQuickSearch}
      quickSearch={quickSearch}
    />
  );
};
