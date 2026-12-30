import {
  CategoryScale,
  ChartData,
  Chart as ChartJS,
  ChartOptions,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Scale,
  Title,
  Tooltip,
} from 'chart.js';
import { useEffect } from 'react';
import * as React from 'react';
import { Line } from 'react-chartjs-2';
import { useChartDataStateContext } from '../../../../providers/chartData';
import { IChartData, IChartDataProps } from '../../model';
import { useGeneratedTitle } from '../../hooks/hooks';
import { splitTitleIntoLines, getPredictableColor, createFontConfig } from '../../utils';
import { getNumberOrUndefined } from '@/utils/string';
import { isDefined, isNullOrWhiteSpace, undefinedIfEmpty } from '@/utils/nullables';

interface ILineChartProps extends IChartDataProps {
  data: IChartData;
}

ChartJS.register(CategoryScale, LineController, LineElement, PointElement, LinearScale, Title, Tooltip, Legend);

const LineChart: React.FC<ILineChartProps> = ({ data }) => {
  const {
    axisProperty: xProperty = "",
    valueProperty: yProperty = "",
    axisPropertyLabel = "",
    valuePropertyLabel = "",
    aggregationMethod,
    showLegend,
    showTitle,
    legendPosition,
    showXAxisScale,
    showXAxisTitle,
    showYAxisScale,
    showYAxisTitle,
    tension,
    strokeColor,
    dataMode,
    strokeWidth,
    simpleOrPivot,
    titleFont,
    axisLabelFont,
    legendFont,
    tickFont,
  } = useChartDataStateContext();

  const chartTitle: string = useGeneratedTitle();

  // Check if we're on a small screen
  const isSmallScreen = typeof window !== 'undefined' && window.innerWidth <= 480;

  useEffect(() => {
    if (dataMode === 'url') {
      data.datasets.map((dataset) => {
        dataset.borderColor = undefinedIfEmpty(strokeColor) ?? ('black');
        dataset.pointRadius = isSmallScreen ? 3 : 5; // Smaller points on mobile
        dataset.borderWidth = isDefined(strokeWidth) && strokeWidth > 1 ? strokeWidth : 1;
        dataset.tension = tension;
        return dataset;
      });
    } else {
      // For entity mode, use different colors for each dataset in pivot mode
      const isPivotMode = simpleOrPivot === 'pivot';

      data.datasets.map((dataset, index) => {
        dataset.tension = tension;
        dataset.borderWidth = typeof strokeWidth === 'number' ? strokeWidth : 0;
        dataset.pointRadius = isSmallScreen ? 3 : 5; // Smaller points on mobile

        // Use different colors for each group in pivot mode
        if (isPivotMode) {
          // Generate a unique color for each dataset based on its label
          const label = undefinedIfEmpty(dataset.label) ?? (`Dataset ${index}`);
          dataset.borderColor = getPredictableColor(label);
          dataset.backgroundColor = dataset.borderColor;
        } else {
          // Use the stroke color for single dataset
          dataset.borderColor = undefinedIfEmpty(strokeColor) ?? ('black');
        }

        return dataset;
      });
    }
  }, [dataMode, data.datasets, strokeColor, strokeWidth, tension, isSmallScreen, simpleOrPivot]);

  const yTitle = (valuePropertyLabel.trim().length > 0) ? `${valuePropertyLabel}` : `${yProperty} (${aggregationMethod})`;

  const options: ChartOptions<"line"> = {
    responsive: true,
    maintainAspectRatio: false,
    aspectRatio: isSmallScreen ? 1.5 : 2, // Smaller aspect ratio on mobile
    layout: {
      padding: {
        top: 10,
        bottom: 10,
        left: 10,
        right: 10,
      },
    },
    transitions: {
      active: {
        animation: {
          duration: isSmallScreen ? 250 : 300,
        },
      },
      resize: {
        animation: {
          duration: isSmallScreen ? 500 : 600,
        },
      },
    },
    plugins: {
      legend: {
        display: !!(showLegend === true) && simpleOrPivot === 'pivot',
        position: isSmallScreen ? 'bottom' : (legendPosition ?? 'top'), // Move legend to bottom on mobile
        labels: {
          boxWidth: isSmallScreen ? 12 : 40,
          padding: isSmallScreen ? 8 : 10,
          font: createFontConfig(legendFont, isSmallScreen ? 10 : 12, 400),
          color: undefinedIfEmpty(legendFont?.color) ?? ('#000000'),
        },
      },
      title: {
        display: !!(showTitle === true && chartTitle.length > 0),
        text: splitTitleIntoLines(chartTitle),
        font: createFontConfig(titleFont, isSmallScreen ? 12 : 16, 'bold'),
        color: undefinedIfEmpty(titleFont?.color) ?? ('#000000'),
        padding: {
          top: isSmallScreen ? 8 : 16,
          bottom: isSmallScreen ? 8 : 16,
        },
      },
    },
    scales: {
      x: {
        title: {
          display: showXAxisTitle === true ? (!isNullOrWhiteSpace(xProperty)) : showXAxisTitle,
          text: dataMode === 'url' ? splitTitleIntoLines(axisPropertyLabel, 12, 1) : splitTitleIntoLines(!isNullOrWhiteSpace(axisPropertyLabel) ? axisPropertyLabel : xProperty, 12, 1),
          font: createFontConfig(axisLabelFont, isSmallScreen ? 10 : 12, getNumberOrUndefined(axisLabelFont?.weight) ?? 400),
          color: undefinedIfEmpty(axisLabelFont?.color) ?? ('#000000'),
          padding: {
            top: isSmallScreen ? 4 : 8,
            bottom: isSmallScreen ? 4 : 8,
          },
        },
        display: !!(showXAxisScale === true),
        offset: true,
        afterFit: (axis: Scale) => {
          axis.height += isSmallScreen ? 16 : 24;
        },
        ticks: {
          maxRotation: 45, // Allow rotation up to 45 degrees
          minRotation: 0,
          font: createFontConfig(tickFont, isSmallScreen ? 9 : 12, 400),
          color: undefinedIfEmpty(tickFont?.color) ?? ('#000000'),
          padding: isSmallScreen ? 4 : 8,
          autoSkip: false, // Show all labels
          maxTicksLimit: undefined, // Remove tick limit
        },
        grid: {
          display: !isSmallScreen, // Hide grid on mobile for cleaner look
        },
      },
      y: {
        title: {
          display: showYAxisTitle === true ? (!isNullOrWhiteSpace(yProperty)) : showYAxisTitle,
          text: dataMode === 'url' ? splitTitleIntoLines(valuePropertyLabel, 10, 1) : splitTitleIntoLines(yTitle, 10, 1),
          font: createFontConfig(axisLabelFont, isSmallScreen ? 10 : 12, getNumberOrUndefined(axisLabelFont?.weight) ?? 400),
          color: undefinedIfEmpty(axisLabelFont?.color) ?? ('#000000'),
          padding: {
            top: isSmallScreen ? 4 : 8,
            bottom: isSmallScreen ? 4 : 8,
          },
        },
        display: !!(showYAxisScale === true),
        beginAtZero: true,
        ticks: {
          font: createFontConfig(tickFont, isSmallScreen ? 9 : 12, 400),
          color: undefinedIfEmpty(tickFont?.color) ?? ('#000000'),
          padding: isSmallScreen ? 4 : 8,
          callback: function (value) {
            // Format large numbers on mobile
            if (isSmallScreen && typeof (value) === "number" && value >= 1000) {
              return (value / 1000).toFixed(1) + 'k';
            }
            return value.toLocaleString();
          },
        },
        grid: {
          display: !isSmallScreen, // Hide grid on mobile
        },
      },
    },
  };

  return <Line data={data as ChartData<"line">} options={options} />;
};

export default LineChart;
