import ComponentsContainer from '@/components/formDesigner/containers/componentsContainer';
import DataTableProvider, { IHasFormDataSourceConfig } from '@/providers/dataTable';
import { FC, memo, PropsWithChildren, ReactElement, useMemo } from 'react';
import { ConfigurableFormItem } from '@/components/formDesigner/components/formItem';
import { evaluateYesNo } from '@/utils/form';
import { FCUnwrapped, FormMode, useNestedPropertyMetadatAccessor } from '@/providers';
import { useFormEvaluatedFilterWithReadiness } from '@/providers/dataTable/filters/evaluateFilter';
import { ITableContextComponentProps } from './models';
import { IModelValidation } from '@/utils/errors';
import { useActualContextExecution, useDeepCompareMemo } from '@/hooks';
import { useStyles } from './styles';
import { ShaForm } from '@/providers/form';
import { useParent } from '@/providers/parentProvider';
import TableContextEmptyState from './tableContextEmptyState';
import { getEntityTypeName, isEntityTypeIdEmpty } from '@/providers/metadataDispatcher/entities/utils';
import { ITableRowData } from '@/providers/dataTable/interfaces';
import { isDefined, isNullOrWhiteSpace } from '@/utils';
import { useDatasetRegister } from '@/providers/datasetManager/hooks';
import { useDataset } from '@/providers/dataTable/hooks';

interface ITableContextInnerProps extends Omit<ITableContextComponentProps, 'disableRefresh'> {
  formMode: FormMode;
  disableRefresh: boolean;
  permanentFilter: string | undefined;
  permanentFilterReady: boolean;
};

/**
 * Helper to check if component has configuration errors (for internal DataTableProvider logic)
 * This does NOT display errors - that's handled by FormComponent wrapper via validateModel
 */
const getInternalValidationStatus = (
  sourceType: ITableContextComponentProps['sourceType'],
  entityType: ITableContextComponentProps['entityType'],
  endpoint: ITableContextComponentProps['endpoint'],
  propertyName: ITableContextComponentProps['propertyName'],
): IModelValidation | undefined => {
  const hasConfigError = !sourceType ||
    (sourceType === 'Entity' && isEntityTypeIdEmpty(entityType)) ||
    (sourceType === 'Url' && isNullOrWhiteSpace(endpoint)) ||
    (sourceType === 'Form' && isNullOrWhiteSpace(propertyName));

  if (hasConfigError) {
    return {
      hasErrors: true,
      componentType: 'dataContext',
      errors: [],
      validationType: 'warning',
    };
  }

  return undefined;
};

const TableContextRegister: FC<ITableContextInnerProps> = ({ id, componentName }) => {
  const dataSource = useDataset();
  useDatasetRegister({ id, name: componentName ?? "", dataset: dataSource });
  return <></>;
};

const TableContextInner: FCUnwrapped<PropsWithChildren<ITableContextInnerProps>> = (props) => {
  const {
    sourceType,
    entityType,
    endpoint,
    customReorderEndpoint,
    id,
    propertyName,
    componentName,
    allowReordering,
    components,
    onBeforeRowReorder,
    onAfterRowReorder,
    children,
  } = props;
  const { styles } = useStyles();
  const parent = useParent();

  const isDesignerMode = props.formMode === 'designer';

  // Use real-time child component tracking in designer mode, fallback to static components prop in runtime
  const childComponentIds = ShaForm.useChildComponentIds(id.replace(`${parent.subFormIdPrefix}.`, ''));

  const hasChildComponents = isDefined(children) || (isDesignerMode
    ? childComponentIds.length > 0
    : (components && components.length > 0) || childComponentIds.length > 0)
  ;

  // Get internal validation status for DataTableProvider (used for internal logic only)
  // Error display is handled by FormComponent wrapper via validateModel
  const internalValidation = getInternalValidationStatus(sourceType, entityType, endpoint, propertyName);

  const provider = (getFieldValue: IHasFormDataSourceConfig["getFieldValue"] | undefined = undefined, onChange: IHasFormDataSourceConfig["onChange"] | undefined = undefined): ReactElement => {
    // Determine the appropriate style class based on designer mode and child components
    const styleClass = isDesignerMode
      ? (hasChildComponents ? styles.dataContextDesignerWithChildren : styles.dataContextDesignerEmpty)
      : (hasChildComponents ? styles.dataContextRuntime : styles.dataContextRuntimeEmpty);

    // If there are validation errors in designer mode, don't render children - just show the empty state or wrapper
    // In runtime mode, always try to render even if there are validation errors
    const hasValidationErrors = internalValidation?.hasErrors;

    // Render wrapper div with computed styleClass; inner children differ based on empty state
    return (
      <div className={styleClass}>
        {isDesignerMode && (hasValidationErrors === true || !hasChildComponents) && !isDefined(children) ? (
          <TableContextEmptyState
            containerId={id}
            componentId={id}
            readOnly={hasValidationErrors}
          />
        ) : (
          <DataTableProvider
            userConfigId={props.id}
            entityType={entityType}
            getDataPath={endpoint}
            propertyName={propertyName ?? ""}
            actionOwnerId={id}
            actionOwnerName={componentName}
            sourceType={props.sourceType}
            initialPageSize={props.defaultPageSize ?? 10}
            dataFetchingMode={props.dataFetchingMode ?? 'paging'}
            getFieldValue={getFieldValue}
            onChange={onChange}
            grouping={props.grouping}
            sortMode={props.sortMode}
            strictSortBy={props.strictSortBy}
            strictSortOrder={props.strictSortOrder}
            standardSorting={props.standardSorting}
            allowReordering={allowReordering ? evaluateYesNo(allowReordering, props.formMode) : false}
            permanentFilter={props.permanentFilter}
            permanentFilterReady={props.permanentFilterReady}
            disableRefresh={props.disableRefresh}
            customReorderEndpoint={customReorderEndpoint}
            onBeforeRowReorder={onBeforeRowReorder}
            onAfterRowReorder={onAfterRowReorder}
            contextValidation={isDesignerMode ? internalValidation : undefined}
          >
            {isDefined(children)
              ? children
              : (
                <ComponentsContainer
                  containerId={id}
                  className={isDesignerMode ? [styles.dataContextComponentsContainer, !hasChildComponents && styles.dataContextComponentsContainerEmpty].filter(Boolean).join(' ') : undefined}
                  itemsLimit={-1}
                  emptyInsertThreshold={20}
                  showHintWhenEmpty={false}
                />
              )}
            <TableContextRegister {...props} />
          </DataTableProvider>
        )}
      </div>
    );
  };

  if (props.hidden === true) {
    return null;
  }

  const componentContent = sourceType === 'Form'
    ? (
      <ConfigurableFormItem<ITableRowData[]> model={{ ...props, hideLabel: true }} wrapperCol={{ md: 24 }}>
        {(value, onChange) => provider(() => value ?? [], onChange)}
      </ConfigurableFormItem>
    )
    : provider();

  return componentContent;
};

const MemoTableContextInner = memo(TableContextInner);

export const TableContext: FCUnwrapped<PropsWithChildren<ITableContextComponentProps & { formMode: FormMode }>> = (props) => {
  const uniqueKey = useMemo(() => {
    return `${props.sourceType}_${props.propertyName}_${getEntityTypeName(props.entityType) ?? 'empty'}`; // is used just for re-rendering
  }, [props.sourceType, props.propertyName, props.entityType]);

  const disableRefresh: boolean = useActualContextExecution(props.disableRefresh, undefined, false);

  const propertyMetadataAccessor = useNestedPropertyMetadatAccessor(props.entityType);
  const { filter: permanentFilter, ready: permanentFilterReady } = useFormEvaluatedFilterWithReadiness({ filter: props.permanentFilter, metadataAccessor: propertyMetadataAccessor });
  const memoFilter = useDeepCompareMemo(() => permanentFilter, [permanentFilter]);


  return (
    <MemoTableContextInner key={uniqueKey} {...props} disableRefresh={disableRefresh} permanentFilter={memoFilter} permanentFilterReady={permanentFilterReady}>
      {props.children}
    </MemoTableContextInner>
  );
};
