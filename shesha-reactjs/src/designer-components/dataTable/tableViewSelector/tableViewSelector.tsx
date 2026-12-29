import _ from 'lodash';
import { FC } from 'react';
import TableViewSelectorRenderer from '@/components/tableViewSelectorRenderer';
import { evaluateDynamicFilters } from '@/utils/datatable';
import { ITableViewSelectorComponentProps } from './models';
import {
  useDataFetchDependency,
  useDataTableStoreOrUndefined,
  useGlobalState,
  useNestedPropertyMetadatAccessor,
  useSheshaApplication,
} from '@/providers';
import { useDeepCompareEffect } from '@/hooks/useDeepCompareEffect';
import { useShaFormDataUpdate, useShaFormInstance } from '@/providers/form/providers/shaFormProvider';
import { useDataContextOrUndefined } from '@/providers/dataContextProvider/contexts';
import { useStyles } from '../tableContext/styles';
import { useDataContextManagerOrUndefined } from '@/providers/dataContextManager/hooks';
import { useDataset } from '@/providers/datasetManager/hooks';
import { isDefined } from '@/utils';

type ITableViewSelectorProps = ITableViewSelectorComponentProps;

export const TableViewSelector: FC<ITableViewSelectorProps> = ({
  id,
  filters,
  hidden,
  showIcon,
  datasetId,
}) => {
  const tableContext = useDataTableStoreOrUndefined();
  const dataset = useDataset(datasetId);
  const store = dataset ?? tableContext;

  if (!isDefined(store))
    throw new Error('No data source is available for this Table view selector');

  const {
    changeSelectedStoredFilterIds,
    selectedStoredFilterIds,
    setPredefinedFilters,
    predefinedFilters,
    modelType,
  } = store;

  const { styles } = useStyles();

  useShaFormDataUpdate();

  const application = useSheshaApplication();
  const { globalState } = useGlobalState();
  const { formData, formMode } = useShaFormInstance();
  const dataContextManager = useDataContextManagerOrUndefined();
  const pageContext = dataContextManager?.getPageContext();
  const dataContext = useDataContextOrUndefined();
  const propertyMetadataAccessor = useNestedPropertyMetadatAccessor(modelType);

  const selectedFilterId =
    selectedStoredFilterIds && selectedStoredFilterIds.length > 0 ? selectedStoredFilterIds[0] : null;

  const dataFetchDep = useDataFetchDependency(id, store);

  //#region Filters
  const debounceEvaluateDynamicFiltersHelper = (): void => {
    const match = [
      { match: 'data', data: formData },
      { match: 'globalState', data: globalState },
      { match: 'pageContext', data: { ...pageContext?.getFull() } },
    ];

    if (dataContextManager)
      match.push({ match: 'contexts', data: dataContextManager.getDataContextsData(dataContext?.id) });

    const permissionedFilters = filters.filter((f) => !f.permissions || application.anyOfPermissionsGranted(f.permissions));

    evaluateDynamicFilters(
      permissionedFilters,
      match,
      propertyMetadataAccessor,
    ).then((evaluatedFilters) => {
      dataFetchDep.ready();
      setPredefinedFilters(evaluatedFilters);
    }).catch((error) => {
      console.error('Failed to evaluate dynamic filters', error);
      throw error;
    });
  };

  useDeepCompareEffect(() => {
    debounceEvaluateDynamicFiltersHelper();
  }, [store, filters, formData, globalState, dataContextManager?.lastUpdate]);

  //#endregion

  const changeSelectedFilter = (id: string | undefined): void => {
    changeSelectedStoredFilterIds(id ? [id] : []);
  };

  const defaultTitle = predefinedFilters?.length ? predefinedFilters[0]?.name : null;

  const isDesignerMode = formMode === 'designer';

  if (!defaultTitle) {
    if (isDesignerMode) {
      // WYSIWYG fallback when no filters are configured
      return (
        <div className={styles.hintContainer}>
          <div className={styles.viewSelectorMockup}>
            View: Default
          </div>
        </div>
      );
    }

    return null;
  }

  return (
    <TableViewSelectorRenderer
      hidden={hidden && !isDesignerMode}
      filters={predefinedFilters || []}
      onSelectFilter={changeSelectedFilter}
      selectedFilterId={selectedFilterId ?? undefined}
      showIcon={showIcon}
    />
  );
};
