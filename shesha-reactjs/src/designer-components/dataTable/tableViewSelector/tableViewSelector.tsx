import _ from 'lodash';
import { FC } from 'react';
import TableViewSelectorRenderer from '@/components/tableViewSelectorRenderer';
import { evaluateDynamicFilters } from '@/utils/datatable';
import { ITableViewSelectorComponentProps } from './models';
import {
  useDataFetchDependency,
  useDataTableStore,
  useGlobalState,
  useNestedPropertyMetadatAccessor,
  useSheshaApplication,
} from '@/providers';
import { useDeepCompareEffect } from '@/hooks/useDeepCompareEffect';
import { useShaFormDataUpdate, useShaFormInstance } from '@/providers/form/providers/shaFormProvider';
import { useDataContextOrUndefined } from '@/providers/dataContextProvider/contexts';
import { useStyles } from '../tableContext/styles';
import { useDataContextManagerOrUndefined } from '@/providers/dataContextManager/hooks';

import { isDefined, isNotEmpty, isNotNullOrWhiteSpace } from '@/utils/nullables';

type ITableViewSelectorProps = ITableViewSelectorComponentProps;

export const TableViewSelector: FC<ITableViewSelectorProps> = ({
  id,
  filters,
  hidden,
  showIcon,
}) => {
  const {
    changeSelectedStoredFilterIds,
    selectedStoredFilterIds,
    setPredefinedFilters,
    predefinedFilters,
    modelType,
  } = useDataTableStore();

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
    isDefined(selectedStoredFilterIds) && selectedStoredFilterIds.length > 0 ? selectedStoredFilterIds[0] : null;

  const dataFetchDep = useDataFetchDependency(id);

  //#region Filters
  const debounceEvaluateDynamicFiltersHelper = (): void => {
    const match = [
      { match: 'data', data: formData },
      { match: 'globalState', data: globalState },
      { match: 'pageContext', data: { ...pageContext?.getFull() } },
    ];

    if (isDefined(dataContextManager))
      match.push({ match: 'contexts', data: dataContextManager.getDataContextsData(dataContext?.id) });

    const permissionedFilters = filters.filter((f) => !isDefined(f.permissions) || application.anyOfPermissionsGranted(f.permissions));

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
  }, [filters, formData, globalState, dataContextManager?.lastUpdate]);

  //#endregion

  const changeSelectedFilter = (id: string | undefined): void => {
    changeSelectedStoredFilterIds(isNotNullOrWhiteSpace(id) ? [id] : []);
  };

  const defaultTitle = isNotEmpty(predefinedFilters?.length) ? predefinedFilters[0]?.name : null;

  const isDesignerMode = formMode === 'designer';

  if (!isNotNullOrWhiteSpace(defaultTitle)) {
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
      hidden={!isDefined(hidden) || hidden === false ? hidden : (!isDesignerMode)}
      filters={predefinedFilters ?? ([])}
      onSelectFilter={changeSelectedFilter}
      selectedFilterId={selectedFilterId ?? undefined}
      showIcon={showIcon}
    />
  );
};
