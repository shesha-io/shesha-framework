import { useMemo } from 'react';
import * as React from 'react';
import { Button } from 'antd';
import { ListItem, SortableItem, ListItemFactory, ListEditorSectionRenderingFn, IListEditorContext, ListEditorChildrenFn, IListEditor, ItemChangeDetails } from './models';
import { PlusCircleOutlined } from '@ant-design/icons';
import { ReactSortable } from 'react-sortablejs';
import { useStyles } from './styles/styles';
import { ListItemWrapper } from './listItemWrapper';
import { isNonEmptyArray } from '@/utils/array';
import { isDefined, isNotNullOrWhiteSpace, isNullOrWhiteSpace } from '@/utils/nullables';
import { nanoid } from '@/utils/uuid';

export interface IListEditorRendererProps<TItem extends ListItem> {
  contextAccessor: () => IListEditorContext<TItem>;
  children: ListEditorChildrenFn<TItem>;
  level?: number | undefined;
  header?: ListEditorSectionRenderingFn<TItem> | undefined;
  parentItem?: TItem | undefined;
  maxItemsCount?: number | undefined;
}

interface MakeListContextArgs<TItem extends ListItem> {
  value: TItem[];
  onChange: (value: TItem[]) => void;
  onReorder: (value: TItem[], prevValue: TItem[]) => void;
  initNewItem: (items: TItem[]) => TItem;
  selectedItem?: TItem | undefined;
  setSelectedItem?: ((item: TItem | undefined) => void) | undefined;
}

const makeListContext = <TItem extends ListItem>({ value, onChange, initNewItem, selectedItem, setSelectedItem, onReorder }: MakeListContextArgs<TItem>): IListEditor<TItem> => {
  const context: IListEditor<TItem> = {
    value,
    deleteItem: function (index: number): void {
      const newValue = [...value];

      const deletedItem = newValue.splice(index, 1);
      if (isDefined(setSelectedItem) && isDefined(selectedItem) && selectedItem === deletedItem[0]) {
        setSelectedItem(undefined);
      }

      onChange(newValue);
    },
    addItem: function (factory?: ListItemFactory<TItem>): void {
      const factoryToUse = factory ?? (initNewItem);
      const newItem = factoryToUse(value);
      const newValue = [...value];
      newValue.push(newItem);

      setSelectedItem?.(newItem);
      onChange(newValue);
    },
    insertItem: function (index: number): void {
      const newItem = initNewItem(value);
      const newValue = [...value];
      newValue.splice(index, 0, newItem);

      // setSelectedItem(newItem);
      onChange(newValue);
    },
    updateItem: function (index: number, item: TItem): void {
      const newValue = [...value];
      newValue[index] = { ...item } as TItem;
      onChange(newValue);
    },
    updateList: function (newItems: TItem[]): void {
      onReorder(newItems, value);
    },
  };
  return context;
};

export const ListEditorRenderer = <TItem extends ListItem>(props: IListEditorRendererProps<TItem>): React.JSX.Element => {
  const { styles } = useStyles();
  const { contextAccessor, children, header, level = 1, parentItem, maxItemsCount } = props;
  const {
    value,
    deleteItem,
    addItem,
    insertItem,
    updateList,
    readOnly,
    selectedItem,
    setSelectedItem,
    refresh,
  } = contextAccessor();

  const itemKeys = useMemo(() => new WeakMap<TItem, string>(), []);
  const getItemKey = (item: TItem): string => {
    if (isNotNullOrWhiteSpace(item.id))
      return item.id;
    let key = itemKeys.get(item);
    if (key === undefined) {
      key = nanoid();
      itemKeys.set(item, key);
    }
    return key;
  };

  const onAddClick = (): void => {
    addItem();
  };

  const sortableItems = useMemo(() => {
    return isNonEmptyArray(value)
      ? value.map<SortableItem<TItem>>((item, index) => ({ data: item, id: index }))
      : [];
  }, [value]);

  const listHasChanged = (newState: SortableItem<TItem>[]): boolean => {
    if (value.length !== newState.length)
      return true;

    const changedIndex = newState.find((item, index) => {
      return item.data !== value[index];
    });
    return Boolean(changedIndex);
  };

  const onSetList = (newState: SortableItem<TItem>[]): void => {
    const chosen = newState.some((item) => item.chosen === true);
    if (chosen)
      return;

    if (listHasChanged(newState)) {
      const rawItems = newState.map<TItem>((m) => m.data);
      updateList(rawItems);
    }
  };

  const headerRenderer = isDefined(header)
    ? header
    : () => ((!isDefined(maxItemsCount) || sortableItems.length < maxItemsCount) && <Button icon={<PlusCircleOutlined />} shape="round" onClick={onAddClick} size="small" disabled={readOnly ?? false}>Add</Button>);

  return (
    <div className={styles.list}>
      <div className={styles.listHeader}>
        {headerRenderer({ contextAccessor, level, parentItem })}
      </div>
      <div className={styles.listContainer}>

        <ReactSortable<SortableItem<TItem>>
          list={sortableItems}
          setList={onSetList}
          fallbackOnBody={true}
          swapThreshold={0.5}
          group={{
            name: 'rows',
          }}
          sort={true}
          draggable={`.${styles.listItem}`}
          animation={75}
          ghostClass={styles.listItemGhost}
          emptyInsertThreshold={20}
          handle={`.${styles.dragHandle}`}
          scroll={true}
          bubbleScroll={true}
          disabled={readOnly}
        >
          {value.map((item, index) => {
            const localItemChange = (newValue: TItem, changeDetails?: ItemChangeDetails): void => {
              Object.assign(item, newValue);

              const skipValueUpdate = isDefined(changeDetails) && changeDetails.isReorder && (changeDetails.childsLengthDelta ?? 0) < 0;
              refresh(!skipValueUpdate);
            };

            return (
              <ListItemWrapper
                key={getItemKey(item)}
                onDelete={() => {
                  deleteItem(index);
                }}
                onDragHandleClick={() => {
                  setSelectedItem(item);
                }}
                onInsert={(insertPosition) => {
                  const newIndex = index + (insertPosition === 'before' ? 0 : 1);
                  insertItem(newIndex);
                }}
                readOnly={readOnly ?? false}
                isLast={index === value.length - 1}
                {...(isDefined(selectedItem) && !isNullOrWhiteSpace(selectedItem.id) && item.id === selectedItem.id ? { className: styles.listItemSelected } : {})}
              >
                {children({
                  item,
                  itemOnChange: localItemChange,
                  index,
                  readOnly: readOnly === true,
                  nestedRenderer: ({ items, onChange, initNewItem }) => {
                    const childListContext = makeListContext({
                      value: items,
                      onChange: (newItems) => {
                        onChange(newItems);
                      },
                      onReorder: (newItems, prevValue) => {
                        onChange(newItems, { isReorder: true, childsLengthDelta: newItems.length - prevValue.length });

                        const gotItem = prevValue.length < newItems.length;
                        refresh(gotItem);
                      },
                      initNewItem: (items) => {
                        return initNewItem(items);
                      },
                      selectedItem,
                      setSelectedItem,
                    });
                    const itemContextAccessor = (): IListEditorContext<TItem> => {
                      const accessor: IListEditorContext<TItem> = {
                        ...childListContext,
                        refresh: refresh,
                        readOnly: readOnly === true,
                        selectedItem,
                        setSelectedItem,
                      };
                      return accessor;
                    };
                    const itemLevel = level + 1;
                    return (
                      <ListEditorRenderer
                        level={itemLevel}
                        parentItem={item}
                        contextAccessor={itemContextAccessor}
                        header={headerRenderer}
                      >
                        {props.children}
                      </ListEditorRenderer>
                    );
                  },
                })}
              </ListItemWrapper>
            );
          })}
        </ReactSortable>

      </div>
    </div>
  );
};
