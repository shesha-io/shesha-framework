import { render, screen } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { DatasetManagerContext } from '..';
import { useDataset } from '../hooks';
import { DatasetManagerInstance } from '../instance';
import { IDatasetInstance } from '../../dataTable/models';

describe('useDataset', () => {
  it('finds a dataset registered between render and subscription', () => {
    const manager = new DatasetManagerInstance('root');
    const dataset = {
      state: { quickSearch: 'registered-table' },
      subscribe: () => () => {},
    } as unknown as IDatasetInstance;

    const Consumer = (): React.JSX.Element => <div>{useDataset('table')?.quickSearch ?? 'missing'}</div>;
    const Tree = (): React.JSX.Element => {
      useLayoutEffect(() => {
        manager.registerDatasetOnce({ id: 'table', name: 'Table', dataset });
      }, []);

      return (
        <DatasetManagerContext.Provider value={manager}>
          <Consumer />
        </DatasetManagerContext.Provider>
      );
    };

    render(<Tree />);
    expect(screen.getByText('registered-table')).toBeDefined();
  });
});
