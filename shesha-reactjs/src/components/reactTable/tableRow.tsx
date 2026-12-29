import { MoreOutlined } from '@ant-design/icons';
import classNames from 'classnames';
import { FC, ReactNode, useRef } from 'react';
import * as React from 'react';
import { Row } from 'react-table';
import { RowCell } from './rowCell';
import { CrudProvider } from '@/providers/crudContext';
import { InlineSaveMode } from './interfaces';
import { IFlatComponentsStructure } from '@/providers/form/models';
import { useDataTableStore } from '@/providers/index';
import { useStyles } from './styles/styles';
import { ITableRowData } from '@/providers/dataTable/interfaces';

type RowEditMode = 'read' | 'edit';

export interface ISortableRowProps<TData extends ITableRowData = ITableRowData> {
  prepareRow: (row: Row<TData>) => void;
  onClick: (row: Row<TData>) => void;
  onDoubleClick: (row: Row<TData>) => void;
  onRowClick?: ((row: Row<TData>) => void) | undefined;
  onRowHover?: ((row: Row<TData>) => void) | undefined;
  row: Row<TData>;
  index: number;
  selectedRowIndex?: number | undefined;
  allowEdit: boolean;
  updater?: ((rowIndex: number, data: TData) => Promise<TData>) | undefined;
  allowDelete: boolean;
  deleter?: ((rowIndex: number, data: TData) => Promise<void>) | undefined;
  editMode?: RowEditMode | undefined;
  allowChangeEditMode: boolean;
  inlineSaveMode?: InlineSaveMode | undefined;
  inlineEditorComponents?: IFlatComponentsStructure | undefined;
  inlineDisplayComponents?: IFlatComponentsStructure | undefined;
  onMouseOver?: (cellRef: React.RefObject<HTMLDivElement | null> | undefined, isContentOverflowing?: boolean) => void;
  onMouseLeave?: (event: React.MouseEvent<HTMLElement>) => void;
  showExpandedView?: boolean | undefined;
  striped?: boolean | undefined;
}

export const RowDragHandle: FC = () => {
  const { setDragState } = useDataTableStore();
  const handleMouseDown = (): void => {
    setDragState('started');
  };
  const handleMouseUp = (): void => {
    setDragState(null);
  };
  return (
    <div className="row-handle" style={{ cursor: 'grab' }} onMouseDown={handleMouseDown} onMouseUp={handleMouseUp}>
      <MoreOutlined />
    </div>
  );
};

const TableRowInternal = <TData extends ITableRowData = ITableRowData>(props: ISortableRowProps<TData>): ReactNode => {
  const { row, onClick, onDoubleClick, onRowClick, onRowHover, index, selectedRowIndex, editMode, onMouseOver, showExpandedView = false, striped } = props;

  const { styles } = useStyles();
  const { dragState, setDragState } = useDataTableStore();
  const tableRef = useRef(null);
  const clickTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDoubleClickRef = useRef(false);

  // Cleanup timeout on unmount
  React.useEffect(() => () => {
    if (clickTimeoutRef.current) clearTimeout(clickTimeoutRef.current);
  }, []);

  const handleRowClick = (event: React.MouseEvent<HTMLDivElement>): void => {
    const target = event.target as HTMLElement;

    const isInPortal = Boolean(target.closest('.ant-select-dropdown') ||
      target.closest('.ant-picker-dropdown') ||
      target.closest('.ant-dropdown') ||
      target.closest('.ant-drawer') ||
      target.closest('.ant-tooltip'));

    const isEditableElement = Boolean(target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' ||
      target.tagName === 'BUTTON' ||
      target.closest('.ant-select') ||
      target.closest('.ant-picker') ||
      target.closest('.ant-input-number') ||
      target.closest('.ant-checkbox') ||
      target.closest('.ant-radio') ||
      target.closest('.ant-switch') ||
      target.closest('.ant-slider') ||
      target.closest('.ant-rate') ||
      target.closest('.ant-upload') ||
      target.closest('.sha-form-cell') ||
      target.closest('[contenteditable="true"]'));


    if (isEditableElement || isInPortal || editMode === 'edit') {
      return;
    }

    // Reset double-click flag for a fresh click sequence
    isDoubleClickRef.current = false;

    // Clear any existing timeout
    if (clickTimeoutRef.current) {
      clearTimeout(clickTimeoutRef.current);
      clickTimeoutRef.current = null;
    }

    // Use a timeout to detect if this is part of a double-click
    clickTimeoutRef.current = setTimeout(() => {
      // Only execute click logic if it wasn't part of a double-click
      if (!isDoubleClickRef.current) {
        onClick(row);
        if (onRowClick) {
          onRowClick(row);
        }
      }
      isDoubleClickRef.current = false;
      clickTimeoutRef.current = null;
    }, 250); // 250ms timeout to detect double-click
  };

  const handleRowDoubleClick = (): void => {
    // Mark that a double-click occurred
    isDoubleClickRef.current = true;

    // Clear any pending click timeout
    if (clickTimeoutRef.current) {
      clearTimeout(clickTimeoutRef.current);
      clickTimeoutRef.current = null;
    }

    // Execute double-click logic
    onDoubleClick(row);
  };

  const handleRowMouseEnter = (): void => {
    if (dragState === 'finished')
      setDragState(null);
    if (onRowHover) {
      onRowHover(row);
    }
  };

  const rowId = row.original.id;

  const getCellRef = React.useCallback((cellRef: React.RefObject<HTMLDivElement | null> | undefined, isContentOverflowing: boolean | undefined) => {
    onMouseOver?.(cellRef, isContentOverflowing);
  }, [onMouseOver]);

  return (
    <div
      onMouseEnter={handleRowMouseEnter}
      ref={tableRef}
      onClick={handleRowClick}
      onDoubleClick={handleRowDoubleClick}
      {...row.getRowProps()}
      className={classNames(
        styles.tr,
        styles.trBody,
        { [styles.trOdd]: striped === true && index % 2 === 0 },
        { [styles.trSelected]: selectedRowIndex === index || row.isSelected },
      )}
      key={rowId}
    >
      {row.cells.map((cell, cellIndex) => {
        return (
          <RowCell
            showExpandedView={showExpandedView}
            cell={cell}
            getCellRef={getCellRef}
            key={cellIndex}
            row={row.cells}
            rowIndex={index}
          />
        );
      })}
    </div>
  );
};

export const SimpleTableRow = <TData extends ITableRowData = ITableRowData>(props: ISortableRowProps<TData>): ReactNode => {
  const {
    row,
    prepareRow,
    index,
    updater,
    deleter,
    allowEdit,
    allowDelete,
    editMode,
    allowChangeEditMode,
    inlineSaveMode,
    inlineEditorComponents,
    inlineDisplayComponents,
  } = props;

  React.useMemo(() => {
    prepareRow(row);
  }, [prepareRow, row]);

  const localUpdater = React.useMemo(() => updater ? (data: TData) => updater(index, data) : undefined, [updater, index]);
  const localDeleter = React.useMemo(() => deleter ? () => deleter(index, row.original) : undefined, [deleter, index, row]);

  return (
    <CrudProvider<TData>
      index={index}
      isNewObject={false}
      data={row.original}
      allowEdit={allowEdit}
      updater={localUpdater}
      allowDelete={allowDelete}
      deleter={localDeleter}
      mode={editMode === 'edit' ? 'update' : 'read'}
      allowChangeMode={allowChangeEditMode}
      autoSave={inlineSaveMode === 'auto'}
      editorComponents={inlineEditorComponents}
      displayComponents={inlineDisplayComponents}
    >
      <TableRowInternal {...props} />
    </CrudProvider>
  );
};

export const SortableRow = <TData extends ITableRowData = ITableRowData>(props: ISortableRowProps<TData>): ReactNode => {
  return <SimpleTableRow<TData> {...props} />;
};

interface ITableRowProps<TData extends ITableRowData = ITableRowData> extends ISortableRowProps<TData> {
  allowReordering: boolean;
}

export const TableRowInner = <TData extends ITableRowData = ITableRowData>(props: ITableRowProps<TData>): ReactNode => {
  const { allowReordering, ...rest } = props;
  const Row = React.useMemo(() => (allowReordering ? SortableRow : SimpleTableRow), [allowReordering]);

  return <Row<TData> {...rest} />;
};

export const TableRow = React.memo(TableRowInner) as typeof TableRowInner;

