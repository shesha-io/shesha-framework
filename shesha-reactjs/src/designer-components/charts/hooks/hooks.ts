import { useChartDataStateContext } from '@/providers';
import { useEffect, useState, useMemo } from 'react';
import { IChartData } from '../model';
import { aggregateValues, getPredictableColor, getPredictableColorPolarArea, getPropertyValue, stringifyValues } from '../utils';
import { isEntityTypeIdentifier } from '@/providers/metadataDispatcher/entities/utils';
import { isDefined, isNotNullOrWhiteSpace, isNullOrWhiteSpace, undefinedIfEmpty } from '@/utils/nullables';
import { IDataSet } from '@/providers/chartData/context';
import { isNonEmptyArray } from '@/utils/array';

export const useIsSmallScreen = (): boolean => {
  const [isSmallScreen, setIsSmallScreen] = useState(
    typeof window !== 'undefined' && window.innerWidth <= 480,
  );

  useEffect(() => {
    const handleResize = (): void => {
      setIsSmallScreen(window.innerWidth <= 480);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return isSmallScreen;
};


/**
 * Create title for the chart based on the chart type
 * @listens chartType chart type
 * @listens dataMode data mode
 * @listens xProperty x-axis property
 * @listens yProperty y-axis property
 * @listens aggregationMethod aggregation method
 * @listens groupingProperty legend property
 * @listens entityType entity type
 * @listens title title
 * @returns title for the chart
 */
export const useGeneratedTitle = (): string => {
  const {
    axisProperty: xProperty,
    valueProperty: yProperty,
    aggregationMethod,
    title,
    groupingProperty,
    dataMode,
    entityType,
    simpleOrPivot,
  } = useChartDataStateContext();

  const entityTypeArray = dataMode === 'entityType' && typeof entityType === 'string' ? entityType.split('.') : [];

  const entityClassName = dataMode === 'entityType'
    ? typeof entityType === 'string'
      ? entityTypeArray[entityTypeArray.length - 1]
      : isEntityTypeIdentifier(entityType)
        ? entityType.name
        : ''
    : '';

  return !isNullOrWhiteSpace(title)
    ? title
    : dataMode === 'entityType'
      ? `${entityClassName}: ${xProperty} vs ${yProperty} (${aggregationMethod})${isNotNullOrWhiteSpace(groupingProperty) && simpleOrPivot === 'pivot' ? `, grouped by ${groupingProperty}` : ''}`
      : '';
};

/**
 * Prepare pivot chart data
 * @param data raw data
 * @param axisProperty axis property
 * @param groupingProperty legend property
 * @param valueProperty value property
 * @param aggregationMethod aggregation method (sum, average, count, min, max)
 * @param chartType chart type (bar, line, pie)
 * @param refLists reference lists for the legend property
 * @returns prepared pivot chart data
 */
export const useProcessedChartData = (): IChartData => {
  const {
    data,
    axisProperty,
    groupingProperty,
    valueProperty,
    strokeColor,
    aggregationMethod,
    chartType,
    strokeWidth,
    tension,
    simpleOrPivot,
  } = useChartDataStateContext();
  const memoData = useMemo(() => stringifyValues(data ?? []), [data]);
  let labels = memoData.length
    ? [...new Set(memoData.map((item) => !isNullOrWhiteSpace(axisProperty) ? getPropertyValue(item, axisProperty) : ""))]
    : [];
  let datasets: IDataSet[] = [];

  if (simpleOrPivot === 'simple' || !isNotNullOrWhiteSpace(groupingProperty)) {
    // Generate different colors for each data point based on the label
    const colors = labels.map((label) => {
      const labelStr = typeof label === 'string' ? label : label + '';
      // Use more transparent colors for polar area charts
      return chartType === 'polarArea'
        ? getPredictableColorPolarArea(labelStr)
        : getPredictableColor(labelStr);
    });

    datasets = [
      {
        label: `${valueProperty} (${aggregationMethod})`,
        data: labels.map((label) => {
          const matchingItems = memoData.filter((item) => {
            return !isNullOrWhiteSpace(axisProperty) && getPropertyValue(item, axisProperty) === label;
          });
          return matchingItems.length > 0 && !isNullOrWhiteSpace(aggregationMethod) && !isNullOrWhiteSpace(valueProperty)
            ? aggregateValues(matchingItems, aggregationMethod, valueProperty)
            : 0;
        }),
        fill: false,
        borderColor: undefinedIfEmpty(strokeColor) ?? ('#fff'),
        backgroundColor: isNonEmptyArray(colors) ? colors : undefined,
        pointRadius: 5,
        borderWidth: typeof strokeWidth === 'number' ? strokeWidth : 0,
        tension: typeof tension === 'number' ? tension : 0.0,
      },
    ];
  } else {
    // Pivot mode - multiple datasets based on legend property
    const legendItems = [
      ...new Set(memoData.map((item) => getPropertyValue(item, groupingProperty))),
    ];

    datasets = legendItems.map<IDataSet>((legend) => {
      const strLegend = typeof legend === 'string' ? legend : legend + '';
      const barBackgroundColor = chartType === 'polarArea'
        ? getPredictableColorPolarArea(strLegend)
        : getPredictableColor(strLegend);
      let colors: string[] = [];
      const legendDisplayValue = legend;
      return {
        label: isDefined(legendDisplayValue) ? String(legendDisplayValue) : "null",
        data: labels.map((label) => {
          const matchingItems = memoData.filter((item) => {
            return !isNullOrWhiteSpace(axisProperty) && getPropertyValue(item, axisProperty) === label && getPropertyValue(item, groupingProperty) === legend;
          });
          switch (chartType) {
            case 'bar':
            case 'line':
              colors.push(barBackgroundColor);
              break;
            default:
              const strLabel = typeof label === 'string' ? label : label + '';
              colors.push(chartType === 'polarArea'
                ? getPredictableColorPolarArea(strLabel)
                : getPredictableColor(strLabel));
              break;
          }
          return matchingItems.length > 0 && !isNullOrWhiteSpace(aggregationMethod) && !isNullOrWhiteSpace(valueProperty)
            ? aggregateValues(matchingItems, aggregationMethod, valueProperty)
            : 0;
        }),
        fill: false,
        borderColor: (simpleOrPivot === 'pivot' && chartType === 'line') ? getPredictableColor(strLegend) : strokeColor ?? '#000000',
        backgroundColor: isNonEmptyArray(colors) ? colors : undefined,
        pointRadius: 5,
        borderWidth: typeof strokeWidth === 'number' ? strokeWidth : 1,
        tension: typeof tension === 'number' ? tension : 0.0,
      } satisfies IDataSet;
    });
  }

  const nonNullLabels = labels.map((label) => label ?? 'null').filter(isDefined);

  return {
    labels: nonNullLabels,
    datasets: datasets,
  };
};

/**
 * Prepare chart data from URL
 * @returns prepared chart data from URL
 */
export const useChartURLData = (): IChartData => {
  const { urlTypeData, strokeColor, strokeWidth, tension, chartType } = useChartDataStateContext();
  const labels = urlTypeData?.labels ?? [];

  const generatedColors = labels.map((label) => {
    const labelStr = typeof label === 'string' ? label : label + '';
    return chartType === 'polarArea' ? getPredictableColorPolarArea(labelStr) : getPredictableColor(labelStr);
  });

  return {
    labels,
    datasets: (urlTypeData?.datasets ?? []).map((dataset) => ({
      ...dataset,
      backgroundColor: isNonEmptyArray(generatedColors) ? generatedColors : dataset.backgroundColor,
      borderColor: undefinedIfEmpty(strokeColor) ?? ('black'),
      borderWidth: typeof strokeWidth === 'number' && strokeWidth > 1 ? strokeWidth : 1,
      strokeColor: undefinedIfEmpty(strokeColor) ?? ('black'),
      tension: typeof tension === 'number' ? tension : 0.0,
    })),
  };
};
