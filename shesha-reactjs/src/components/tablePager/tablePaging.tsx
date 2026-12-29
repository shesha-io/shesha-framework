import { CSSProperties, FC, ReactNode, useCallback, useMemo } from 'react';
import { Pagination, Select } from 'antd';
import { useMedia } from 'react-use';
import { useStyles } from './style';
import { IStyleValue } from '@/providers';

export interface ITablePagerBaseProps extends Pick<IStyleValue, 'font' | 'stylingBoxJson'> {
  /** Whether this component */
  disabled?: boolean | undefined;

  /** The options for page sizes */
  pageSizeOptions: number[];

  /** The current page the table is on */
  currentPage: number;

  /** Total number of rows to display on the table */
  totalRows: number;

  /** the selected page size of the table */
  selectedPageSize: number;

  /** show size changer of the table */
  showSizeChanger?: boolean | undefined;

  /** show size of table rows */
  showTotalItems?: boolean | undefined;

  /** A function to set the page the table should be on */
  setCurrentPage: (page: number) => void;

  /** A function to change  */
  changePageSize: (size: number) => void;
  style?: CSSProperties | undefined;
}

const TablePaging: FC<ITablePagerBaseProps> = (props) => {
  const isWider = useMedia('(min-width: 1202px)');
  const { styles } = useStyles({ font: props.font, stylingBoxJson: props.stylingBoxJson });

  const {
    disabled = false,
    pageSizeOptions,
    currentPage,
    totalRows,
    selectedPageSize,
    showSizeChanger = true,
    showTotalItems = true,
    setCurrentPage,
    changePageSize,
    style,
  } = props;

  const onPageNumberChange = useCallback((page: number, pageSize: number): void => {
    setCurrentPage(page);
    changePageSize(pageSize);
  }, [setCurrentPage, changePageSize]);

  const onShowSizeChange = useCallback((current: number, size: number): void => {
    changePageSize(size);
    setCurrentPage(current);
  }, [changePageSize, setCurrentPage]);

  const showTotal = useCallback((total: number, range: number[]): ReactNode => {
    if (showTotalItems) {
      const text = total > 0 ? `${range[0]}-${range[1]} of ${total} items` : '0 items found';

      return <span title={text}>{text}</span>;
    }

    return null;
  }, [showTotalItems]);

  const pageSizeOpts = useMemo(() => pageSizeOptions.map((s) => `${s}`), [pageSizeOptions]);

  if (!isWider) return null;

  return (
    <div className={styles.pagerContainer} style={style}>
      <Pagination
        className={styles.pager}
        size="small"
        total={totalRows}
        pageSizeOptions={pageSizeOpts}
        current={currentPage}
        pageSize={selectedPageSize}
        showSizeChanger={false}
        onChange={onPageNumberChange}
        onShowSizeChange={onShowSizeChange}
        showLessItems
        disabled={disabled}
        showTotal={showTotal} // TODO: add `filtered from xxx` here if needed
      />
      {showSizeChanger && (
        <Select
          disabled={disabled}
          size="small"
          className={styles.dropdown}
          classNames={{ popup: { root: styles.popup } }}
          options={pageSizeOptions.map((s) => ({ label: `${s} / page`, value: s }))}
          value={selectedPageSize}
          onChange={(value) => onShowSizeChange(currentPage, value)}
        />
      )}
    </div>
  );
};

export default TablePaging;
