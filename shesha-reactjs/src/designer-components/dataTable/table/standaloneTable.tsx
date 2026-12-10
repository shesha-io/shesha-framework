import { CSSProperties, FC } from 'react';
import classNames from 'classnames';
import { ITableComponentProps } from './models';
import { SearchOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { useMainStyles, useStyles } from '@/components/reactTable/styles/styles';
import { DEFAULT_ACTION_COLUMN_WIDTH } from '@/providers/dataTable/contexts';
import { useTableAppearance } from './useTableAppearance';

const columns = [
  { header: 'Heading 1', accessor: 'col1' },
  { header: 'Heading 2', accessor: 'col2' },
] as const;

const dummyRows = [
  { col1: 'Record 1', col2: 'Placeholder Info' },
  { col1: 'Record 2', col2: 'Placeholder Info' },
];

const actionIcons = [SearchOutlined, EditOutlined, DeleteOutlined];

const COLUMN_WIDTH = 150;
const rowStyle: CSSProperties = { display: 'flex' };
const actionCellStyle: CSSProperties = { boxSizing: 'border-box', flex: `0 0 auto`, width: DEFAULT_ACTION_COLUMN_WIDTH };
const dataCellStyle: CSSProperties = { boxSizing: 'border-box', flex: `${COLUMN_WIDTH} 0 auto`, width: COLUMN_WIDTH };

/** The table drawn outside a Data Context, where it has no data: sample columns and rows, styled and laid out as the live table. */
export const StandaloneTable: FC<ITableComponentProps> = (props) => {
  const appearance = useTableAppearance(props);
  const { styles } = useStyles();
  const { styles: mainStyles } = useMainStyles({
    rowBackgroundColor: props.rowBackgroundColor,
    rowAlternateBackgroundColor: props.rowAlternateBackgroundColor,
    rowHoverBackgroundColor: props.rowHoverBackgroundColor,
    rowSelectedBackgroundColor: props.rowSelectedBackgroundColor,
    border: props.border,
    dimensions: props.dimensions,
    headerBackgroundColor: props.headerBackgroundColor,
    rowBorderStyle: props.rowBorderStyle,
    striped: props.striped,
    cellBorderColor: props.cellBorderColor,
    cellBorders: props.cellBorders,
    headerBorder: props.headerBorder,
    cellBorder: props.cellBorder,
    headerShadow: props.headerShadow,
    rowShadow: props.rowShadow,
    rowDividers: props.rowDividers,
    actionIconSize: props.actionIconSize,
    actionIconColor: props.actionIconColor,
    headerFontFamily: appearance.headerFontFamily,
    headerFontSize: appearance.headerFontSize,
    headerFontWeight: appearance.headerFontWeight,
    headerTextColor: appearance.headerTextColor,
    headerTextAlign: appearance.headerTextAlign,
    bodyTextAlign: appearance.bodyTextAlign,
    bodyFontFamily: appearance.bodyFontFamily,
    bodyFontSize: appearance.bodyFontSize,
    bodyFontWeight: appearance.bodyFontWeight,
    bodyFontColor: appearance.bodyFontColor,
    backgroundColor: appearance.backgroundColor,
    rowHeight: appearance.rowHeight,
    rowPadding: appearance.rowPadding,
    rowBorder: appearance.rowBorder,
    boxShadow: appearance.boxShadow,
  });

  return (
    <div className="sha-standalone-table-wrapper sha-datatable-wrapper">
      <div className={appearance.wrapperClassName} style={appearance.wrapperStyle}>
        <div className={mainStyles.shaReactTable}>
          <div className={styles.shaTable}>
            <div className={styles.thead}>
              <div className={classNames(styles.tr, styles.trHead)} style={rowStyle}>
                {actionIcons.map((_, index) => (
                  <div key={index} className={styles.th} style={actionCellStyle} />
                ))}
                {columns.map((column) => (
                  <div key={column.accessor} className={styles.th} style={dataCellStyle}>{column.header}</div>
                ))}
              </div>
            </div>
            <div className={styles.tbody}>
              {dummyRows.map((row, rowIndex) => (
                <div key={rowIndex} className={classNames(styles.tr, styles.trBody, { [styles.trOdd]: props.striped === true && rowIndex % 2 === 0 })}>
                  {actionIcons.map((Icon, index) => (
                    <div key={index} className={classNames(styles.td, styles.shaActionCell)} style={actionCellStyle}>
                      <span className={styles.shaSpanCenterVertically}><Icon /></span>
                    </div>
                  ))}
                  {columns.map((column) => (
                    <div key={column.accessor} className={styles.td} style={dataCellStyle}>{row[column.accessor]}</div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
