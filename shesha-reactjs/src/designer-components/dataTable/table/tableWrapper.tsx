import { FC, Fragment, useMemo, useRef, useEffect, useState } from 'react';
import * as React from 'react';
import { collectMetadataPropertyPaths, filterVisibility, calculateDefaultColumns, convertRowDimensionsToHeight, convertRowBorderStyleToBorder, convertRowStylingBoxToPadding, convertRowPaddingFieldsToPadding, flattenConfiguredColumns, getDataColumnAccessor } from './utils';
import { getStyle } from '@/providers/form/utils';
import { ITableComponentProps } from './models';
import { useFormComponentStyles } from '@/hooks/formComponentHooks';
import { getShadowStyle } from '@/designer-components/_settings/utils/shadow/utils';
import { withFontFallback } from '@/designer-components/_settings/utils/font/utils';
import { getBackgroundImageUrl, getBackgroundStyle } from '@/designer-components/_settings/utils/background/utils';
import { SidebarContainer } from '@/components/sidebarContainer';
import { DataTable } from '@/components/dataTable';
import { DatatableAdvancedFilter } from '@/components/dataTable/advancedFilter';
import { DatatableColumnsSelector } from '@/components/dataTable/columnsSelector';
import {
  useDataTableStore,
  useForm,
  useFormData,
  useGlobalState,
  useSheshaApplication,
} from '@/providers';
import { GlobalTableStyles } from './styles/styles';
import { useDeepCompareEffect } from '@/hooks/useDeepCompareEffect';
import { FilterList } from '../filterList/filterList';
import { useStyles } from './styles';
import { useMetadataOrUndefined } from '@/providers/metadata';
import { useFormDesignerOrUndefined } from '@/providers/formDesigner';
import { StandaloneTable } from './standaloneTable';
import { isPropertiesArray } from '@/interfaces/metadata';
import { ColumnsItemProps } from '@/providers/datatableColumnsConfigurator/models';
import { BackendRepositoryType } from '@/providers/dataTable/repository/backendRepository';
import { isDefined, isNotEmpty, isNotNullOrWhiteSpace, undefinedIfEmpty } from '@/utils/nullables';
import { isNonEmptyArray } from '@/utils/array';

type TableWrapperProps = ITableComponentProps & { columnsMismatch?: boolean };

export const TableWrapper: FC<TableWrapperProps> = (props) => {
  const { id, items: configuredColumns, selectionMode, tableStyle, containerStyle, columnsMismatch } = props;

  const { formMode } = useForm();
  const { data: formData } = useFormData();
  const { globalState } = useGlobalState();
  const { anyOfPermissionsGranted, backendUrl, httpHeaders } = useSheshaApplication();
  const isDesignMode = formMode === 'designer';
  const metadataContext = useMetadataOrUndefined(); // Don't require - DataTable may not be in a DataSource
  const metadata = metadataContext?.metadata;
  const formDesigner = useFormDesignerOrUndefined();
  const hasAutoConfiguredRef = useRef(false);

  const calculatedStyles = useFormComponentStyles(props);
  const allStyles = props.allStyles ?? calculatedStyles;
  const componentIdRef = useRef(id);
  const normalizedConfiguredColumns = useMemo(
    () => flattenConfiguredColumns(
      Array.isArray(configuredColumns) ? configuredColumns as ColumnsItemProps[] : undefined,
    ),
    [configuredColumns],
  );
  const metadataProperties = useMemo(
    () => (isDefined(metadata) && isPropertiesArray(metadata.properties) ? metadata.properties : []),
    [metadata],
  );
  const metadataPropertyNameSet = useMemo(
    () => new Set(collectMetadataPropertyPaths(metadataProperties)),
    [metadataProperties],
  );
  const visibilityFilter = useMemo(
    () => filterVisibility({ data: formData, globalState }),
    [formData, globalState],
  );
  const permissibleColumns = useMemo(
    () => (isDesignMode
      ? normalizedConfiguredColumns
      : normalizedConfiguredColumns
        .filter(({ permissions }) => anyOfPermissionsGranted(permissions ?? ([])))
        .filter(visibilityFilter)),
    [normalizedConfiguredColumns, isDesignMode, anyOfPermissionsGranted, visibilityFilter],
  );
  const hasNonDataColumns = useMemo(
    () => permissibleColumns.some((col) => isDefined(col.columnType) && col.columnType !== 'data'),
    [permissibleColumns],
  );
  const qualifyingColumns = useMemo(
    () => permissibleColumns.filter((permissibleColumn) => {
      if (permissibleColumn.columnType !== 'data') return false;
      const candidate = getDataColumnAccessor(permissibleColumn);
      return isNotNullOrWhiteSpace(candidate) && metadataPropertyNameSet.has(candidate);
    }),
    [permissibleColumns, metadataPropertyNameSet],
  );

  useEffect(() => {
    if (componentIdRef.current !== id) {
      componentIdRef.current = id;
      hasAutoConfiguredRef.current = false;
    }
  }, [id]);

  const shadowStyles = useMemo(() => getShadowStyle(props.shadow), [props.shadow]);

  const finalBoxShadow = useMemo(() => {
    return isDefined(props.shadow) ? shadowStyles.boxShadow : props.boxShadow;
  }, [props.shadow, shadowStyles.boxShadow, props.boxShadow]);

  const effectiveRowHeight = useMemo(() => {
    const converted = convertRowDimensionsToHeight(props.rowDimensions?.height);
    return undefinedIfEmpty(converted) ?? (props.rowHeight);
  }, [props.rowDimensions, props.rowHeight]);

  const effectiveRowPadding = useMemo(() => {
    // Try new individual padding fields first
    const convertedFromFields = convertRowPaddingFieldsToPadding(
      props.rowPaddingTop,
      props.rowPaddingRight,
      props.rowPaddingBottom,
      props.rowPaddingLeft,
    );

    // Fall back to deprecated rowStylingBox for backward compatibility
    const convertedFromBox = convertRowStylingBoxToPadding(props.rowStylingBox);

    return undefinedIfEmpty(convertedFromFields) ?? undefinedIfEmpty(convertedFromBox) ?? (props.rowPadding);
  }, [props.rowPaddingTop, props.rowPaddingRight, props.rowPaddingBottom, props.rowPaddingLeft, props.rowStylingBox, props.rowPadding]);

  const effectiveRowBorder = useMemo(() => {
    const converted = convertRowBorderStyleToBorder(props.rowBorderStyle);
    return undefinedIfEmpty(converted) ?? (props.rowBorder);
  }, [props.rowBorderStyle, props.rowBorder]);

  // Compute effective header font values with backward compatibility
  const effectiveHeaderFontFamily = useMemo(() => {
    return withFontFallback(props.headerFont?.type ?? props.headerFontFamily);
  }, [props.headerFont?.type, props.headerFontFamily]);

  const effectiveHeaderFontSize = useMemo(() => {
    return isNotEmpty(props.headerFont?.size) ? `${props.headerFont.size}px` : props.headerFontSize;
  }, [props.headerFont?.size, props.headerFontSize]);

  const effectiveHeaderFontWeight = useMemo(() => {
    return props.headerFont?.weight ?? props.headerFontWeight;
  }, [props.headerFont?.weight, props.headerFontWeight]);

  const effectiveHeaderTextColor = useMemo(() => {
    return props.headerFont?.color ?? props.headerTextColor;
  }, [props.headerFont?.color, props.headerTextColor]);

  const effectiveHeaderTextAlign = useMemo(() => {
    return props.headerFont?.align;
  }, [props.headerFont?.align]);

  const effectiveBodyTextAlign = useMemo(() => {
    return allStyles.fontStyles.textAlign ?? props.font?.align;
  }, [allStyles.fontStyles.textAlign, props.font?.align]);

  // State for stored file background URL
  const [storedFileBackgroundUrl, setStoredFileBackgroundUrl] = useState<string>('');

  // Fetch stored file URL when background type is 'storedFile'
  useEffect(() => {
    let isCancelled = false;

    const fetchStoredFileUrl = async (): Promise<void> => {
      if (isDefined(props.background) && props.background.type === 'storedFile' && isNotNullOrWhiteSpace(props.background.storedFile?.id)) {
        try {
          const url = await getBackgroundImageUrl(props.background, backendUrl, httpHeaders);
          if (!isCancelled) {
            setStoredFileBackgroundUrl(url);
          }
        } catch (error) {
          if (!isCancelled) {
            console.warn('Failed to fetch stored file background image:', error);
            setStoredFileBackgroundUrl('');
          }
        }
      } else {
        if (!isCancelled) {
          setStoredFileBackgroundUrl('');
        }
      }
    };

    fetchStoredFileUrl().catch((error) => {
      console.error('Failed to fetch stored file background image', error);
    });

    return () => {
      isCancelled = true;
    };
  }, [props.background, backendUrl, httpHeaders]);

  // Convert background object to CSS string
  const effectiveBackground = useMemo(() => {
    const bgStyles = getBackgroundStyle(props.background, undefined, storedFileBackgroundUrl);

    // Build complete background CSS string with all properties
    const parts: string[] = [];

    // Add image or color
    if (isDefined(bgStyles.backgroundImage)) {
      parts.push(bgStyles.backgroundImage);
    } else if (isDefined(bgStyles.backgroundColor)) {
      return bgStyles.backgroundColor; // Color doesn't need size/position
    }

    // Add position if present
    if (isDefined(bgStyles.backgroundPosition)) {
      parts.push(String(bgStyles.backgroundPosition));
    }

    // Add size if present (must come after position with / separator)
    if (isDefined(bgStyles.backgroundSize)) {
      // If position exists, add size with / separator, otherwise add it separately
      if (isDefined(bgStyles.backgroundPosition)) {
        parts[parts.length - 1] = `${parts[parts.length - 1]} / ${String(bgStyles.backgroundSize)}`;
      } else {
        parts.push(`/ ${String(bgStyles.backgroundSize)}`);
      }
    }

    // Add repeat if present
    if (isDefined(bgStyles.backgroundRepeat)) {
      parts.push(String(bgStyles.backgroundRepeat));
    }

    return parts.length > 0 ? parts.join(' ') : undefined;
  }, [props.background, storedFileBackgroundUrl]);

  const { styles } = useStyles({
    // Use resolved font styles from allStyles to properly handle device-specific styling
    fontFamily: allStyles.fontStyles.fontFamily ?? withFontFallback(props.font?.type),
    fontWeight: allStyles.fontStyles.fontWeight ?? props.font?.weight,
    textAlign: allStyles.fontStyles.textAlign ?? props.font?.align,
    color: allStyles.fontStyles.color ?? props.font?.color,
    fontSize: isDefined(allStyles.fontStyles.fontSize)
      ? parseInt(allStyles.fontStyles.fontSize as string, 10)
      : props.font?.size,
    striped: props.striped ?? false,
    hoverHighlight: props.hoverHighlight ?? false,
    rowBackgroundColor: props.rowBackgroundColor,
    rowAlternateBackgroundColor: props.rowAlternateBackgroundColor,
    rowHoverBackgroundColor: props.rowHoverBackgroundColor,
    rowSelectedBackgroundColor: props.rowSelectedBackgroundColor,
  });

  const finalStyle = useMemo(() => {
    let baseStyle;
    if (!(props.enableStyleOnReadonly === true) && props.readOnly === true) {
      baseStyle = {
        ...allStyles.fontStyles,
        ...allStyles.dimensionsStyles,
        ...allStyles.stylingBoxAsCSS,
      };
    } else {
      baseStyle = allStyles.fullStyle;
    }

    const {
      // Remove border properties if border prop is set
      border: borderProp,
      borderTop,
      borderRight,
      borderBottom,
      borderLeft,
      borderWidth,
      borderStyle: borderStyleProp,
      borderColor,
      borderRadius: borderRadiusProp,
      borderTopWidth,
      borderRightWidth,
      borderBottomWidth,
      borderLeftWidth,
      borderTopStyle,
      borderRightStyle,
      borderBottomStyle,
      borderLeftStyle,
      borderTopColor,
      borderRightColor,
      borderBottomColor,
      borderLeftColor,
      borderTopLeftRadius,
      borderTopRightRadius,
      borderBottomLeftRadius,
      borderBottomRightRadius,
      // Remove background properties to prevent duplicate application
      background,
      backgroundColor,
      backgroundImage,
      backgroundSize,
      backgroundPosition,
      backgroundRepeat,
      backgroundAttachment,
      backgroundOrigin,
      backgroundClip,
      ...styleWithoutBorderAndBackground
    } = baseStyle;

    // Only remove border properties if props.border is set
    if (isDefined(props.border)) {
      return styleWithoutBorderAndBackground;
    }

    // Remove background properties but keep border properties
    return {
      borderProp,
      borderTop,
      borderRight,
      borderBottom,
      borderLeft,
      borderWidth,
      borderStyle: borderStyleProp,
      borderColor,
      borderRadius: borderRadiusProp,
      borderTopWidth,
      borderRightWidth,
      borderBottomWidth,
      borderLeftWidth,
      borderTopStyle,
      borderRightStyle,
      borderBottomStyle,
      borderLeftStyle,
      borderTopColor,
      borderRightColor,
      borderBottomColor,
      borderLeftColor,
      borderTopLeftRadius,
      borderTopRightRadius,
      borderBottomLeftRadius,
      borderBottomRightRadius,
      ...styleWithoutBorderAndBackground,
    };
  }, [props.enableStyleOnReadonly, props.readOnly, allStyles, props.border]);

  const {
    isAdvancedFilterVisible,
    isColumnsSelectorVisible,
    toggleAdvancedFilter,
    toggleColumnsSelector,
    registerConfigurableColumns,
    selectedRow,
    setMultiSelectedRow,
    requireColumns,
    allowReordering,
    clearFilters,
    removeColumnFilter,
    tableFilter,
    contextValidation,
    getRepository,
    totalRows,
  } = useDataTableStore();

  const repositoryType = getRepository().repositoryType;
  const isEntitySource = repositoryType === BackendRepositoryType;

  requireColumns(); // our component requires columns loading. it's safe to call on each render

  const shouldRegisterColumns = !isEntitySource ||
    qualifyingColumns.length > 0 ||
    normalizedConfiguredColumns.length === 0 ||
    hasNonDataColumns;

  useDeepCompareEffect(() => {
    // Register columns if:
    // 1. At least one column matches metadata properties, OR
    // 2. There are no configured columns (empty state), OR
    // 3. There are non-data columns that don't need to match metadata
    if (shouldRegisterColumns)
      registerConfigurableColumns(id, permissibleColumns);
    // Note: registerConfigurableColumns is omitted from dependencies to avoid effect re-runs
    // when the actions object is recreated. The effect only needs to re-run when the actual
    // column configuration changes (qualifyingColumns, normalizedConfiguredColumns, etc.)
  }, [shouldRegisterColumns, id, permissibleColumns]);

  // Auto-configure columns when DataTable is dropped into a DataContext
  useEffect(() => {
    let cancelled = false;

    // Only attempt auto-config if we have empty configuredColumns and haven't tried yet
    if (hasAutoConfiguredRef.current || !isDesignMode || !isDefined(formDesigner) || !isEntitySource) {
      return () => {
        cancelled = true;
      };
    }

    if (isNonEmptyArray(configuredColumns)) {
      // Columns already exist - disarm permanently so a transient empty `items` never repopulates defaults
      hasAutoConfiguredRef.current = true;
      return () => {
        cancelled = true;
      };
    }

    if (!isDefined(metadata)) {
      return () => {
        cancelled = true;
      };
    }

    // Mark as attempted to prevent multiple triggers
    hasAutoConfiguredRef.current = true;

    const autoConfigureColumns = async (): Promise<void> => {
      try {
        const defaultColumns = await calculateDefaultColumns(metadata);
        if (!cancelled && defaultColumns.length > 0) {
          formDesigner.updateComponent({
            componentId: id,
            updater: (model) => ({
              ...model,
              items: defaultColumns,
            } as ITableComponentProps),
          });
        }
      } catch {
        // Reset flag to allow retry if it failed (only if not cancelled)
        if (!cancelled) {
          hasAutoConfiguredRef.current = false;
        }
      }
    };

    autoConfigureColumns().catch((error) => {
      console.error('Failed to auto-configure columns', error);
    });

    return () => {
      cancelled = true;
    };
  }, [isDesignMode, formDesigner, metadata, configuredColumns, id, isEntitySource]);

  const renderSidebarContent = (): React.JSX.Element => {
    if (isAdvancedFilterVisible) {
      return <DatatableAdvancedFilter />;
    }

    if (isColumnsSelectorVisible) {
      return <DatatableColumnsSelector />;
    }

    return <Fragment />;
  };

  const hasNoColumns = !isNonEmptyArray(configuredColumns);

  // Check if DataContext has configuration errors (not just info messages)
  const hasContextConfigErrorsOrWarnings = isDefined(contextValidation) &&
    contextValidation.hasErrors && (contextValidation.validationType === 'warning' || contextValidation.validationType === 'error');

  const toggleFieldPropertiesSidebar = (): void => {
    if (!isColumnsSelectorVisible && !isAdvancedFilterVisible)
      toggleAdvancedFilter(true);
    else {
      toggleAdvancedFilter(false);
      toggleColumnsSelector(false);
    }
  };

  // In designer mode, show StandaloneTable if:
  // 1. Columns were deliberately deleted (hasAutoConfiguredRef.current means auto-config was attempted)
  // 2. Parent DataContext has configuration errors
  const shouldShowStandalone = hasNoColumns && hasAutoConfiguredRef.current;

  if (isDesignMode && (shouldShowStandalone || hasContextConfigErrorsOrWarnings)) {
    return (
      <StandaloneTable {...props} />
    );
  }

  return (
    <SidebarContainer
      rightSidebarProps={{
        onOpen: toggleFieldPropertiesSidebar,
        open: isAdvancedFilterVisible || isColumnsSelectorVisible,
        onClose: toggleFieldPropertiesSidebar,
        title: 'Table Columns',
        content: renderSidebarContent,
      }}
      allowFullCollapse
      embedded
    >
      <GlobalTableStyles />
      {tableFilter.length > 0 && <FilterList filters={tableFilter} rows={totalRows ?? 0} clearFilters={clearFilters} removeColumnFilter={removeColumnFilter} />}

      <div className="sha-datatable-wrapper">
        <div className={styles.dataTable} style={finalStyle}>
          <DataTable
            onRowDeleteSuccessAction={props.onRowDeleteSuccessAction}
            onMultiRowSelect={setMultiSelectedRow}
            selectedRowIndex={selectedRow?.index}
            columnsMismatch={columnsMismatch}
            selectionMode={selectionMode}
            freezeHeaders={props.freezeHeaders}
            allowReordering={allowReordering}
            tableStyle={getStyle(tableStyle, formData, globalState)}
            containerStyle={getStyle(containerStyle, formData, globalState)}
            canAddInline={props.canAddInline}
            canAddInlineExpression={props.canAddInlineExpression}
            customCreateUrl={props.customCreateUrl}
            newRowCapturePosition={props.newRowCapturePosition}
            onNewRowInitialize={props.onNewRowInitialize}
            canEditInline={props.canEditInline}
            canEditInlineExpression={props.canEditInlineExpression}
            customUpdateUrl={props.customUpdateUrl}
            canDeleteInline={props.canDeleteInline}
            canDeleteInlineExpression={props.canDeleteInlineExpression}
            customDeleteUrl={props.customDeleteUrl}
            onRowSave={props.onRowSave}
            onRowSaveSuccessAction={props.onRowSaveSuccessAction}
            onDblClick={props.dblClickActionConfiguration}
            inlineSaveMode={props.inlineSaveMode}
            inlineEditMode={props.inlineEditMode}
            minHeight={props.minHeight}
            maxHeight={props.maxHeight}
            noDataText={props.noDataText}
            noDataSecondaryText={props.noDataSecondaryText}
            noDataIcon={props.noDataIcon}
            showExpandedView={props.showExpandedView}
            onRowClick={props.onRowClick}
            onRowDoubleClick={props.onRowDoubleClick}
            onRowHover={props.onRowHover}
            onRowSelect={props.onRowSelect}
            onSelectionChange={props.onSelectionChange}
            rowBackgroundColor={props.rowBackgroundColor}
            rowAlternateBackgroundColor={props.rowAlternateBackgroundColor}
            rowHoverBackgroundColor={props.rowHoverBackgroundColor}
            rowSelectedBackgroundColor={props.rowSelectedBackgroundColor}
            border={props.border}
            striped={props.striped}
            hoverHighlight={props.hoverHighlight}
            backgroundColor={effectiveBackground}
            headerFont={props.headerFont}
            headerFontFamily={effectiveHeaderFontFamily}
            headerFontSize={effectiveHeaderFontSize}
            headerFontWeight={effectiveHeaderFontWeight}
            headerBackgroundColor={props.headerBackgroundColor}
            headerTextColor={effectiveHeaderTextColor}
            headerTextAlign={effectiveHeaderTextAlign}
            bodyTextAlign={effectiveBodyTextAlign}
            rowHeight={effectiveRowHeight}
            rowPadding={effectiveRowPadding}
            rowBorder={effectiveRowBorder}
            rowBorderStyle={props.rowBorderStyle}
            boxShadow={finalBoxShadow}
            dimensions={props.dimensions}
            sortableIndicatorColor={props.sortableIndicatorColor}
            cellTextColor={props.cellTextColor}
            cellBackgroundColor={props.cellBackgroundColor}
            cellBorderColor={props.cellBorderColor}
            cellBorders={props.cellBorders}
            cellPadding={props.cellPadding}
            headerBorder={props.headerBorder}
            cellBorder={props.cellBorder}
            headerShadow={props.headerShadow}
            rowShadow={props.rowShadow}
            rowDividers={props.rowDividers}
            bodyFontFamily={allStyles.fontStyles.fontFamily ?? withFontFallback(props.font?.type)}
            bodyFontSize={isDefined(allStyles.fontStyles.fontSize)
              ? (allStyles.fontStyles.fontSize as string)
              : (isNotEmpty(props.font?.size) ? `${props.font.size}px` : undefined)}
            bodyFontWeight={allStyles.fontStyles.fontWeight ?? props.font?.weight as string}
            bodyFontColor={allStyles.fontStyles.color ?? props.font?.color as string}
            actionIconSize={props.actionIconSize}
            actionIconColor={props.actionIconColor}
          />
        </div>
      </div>
    </SidebarContainer>
  );
};
