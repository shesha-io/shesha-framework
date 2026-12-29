import TableComponent from '../table/tableComponent';
import DataListComponent from '../../dataList/dataListComponent';
import AdvancedFilterButtonComponent from '../advancedFilterButton/advancedFilterButtonComponent';
import PagerComponent from '../pager/pagerComponent';
import QuickSearchComponent from '../quickSearch/quickSearchComponent';
import TableViewSelectorComponent from '../tableViewSelector/tableViewSelectorComponent';

describe('standalone dataset-targeted components', () => {
  // These components no longer require a Data Context parent: the Data Table and
  // DataList are the dataset providers themselves, and the rest target a dataset
  // explicitly via their `datasetId` setting.
  it.each([
    ['Data Table', TableComponent],
    ['DataList', DataListComponent],
    ['Table Filter', AdvancedFilterButtonComponent],
    ['Table Pager', PagerComponent],
    ['Quick Search', QuickSearchComponent],
    ['Table View Selector', TableViewSelectorComponent],
  ])('%s does not require a Data Context parent', (_name, component) => {
    expect(component.requiredParent).toBeUndefined();
  });
});
