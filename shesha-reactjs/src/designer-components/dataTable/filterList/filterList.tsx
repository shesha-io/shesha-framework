
import { ITableFilter } from '@/providers/dataTable/interfaces';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import { Button, Tag } from 'antd';
import { FC, useEffect, useRef } from 'react';
import { useStyles } from './style';

import { isDefined } from '@/utils/nullables';

export interface IFilterListProps {
  filters: ITableFilter[];
  clearFilters?: () => void;
  removeColumnFilter?: (columnId: string) => void;
  rows: number;
}

export const FilterList: FC<IFilterListProps> = ({ filters, clearFilters, removeColumnFilter, rows }) => {
  const filtersRef = useRef<HTMLDivElement>(null);
  const scrollbarLeftArrow = useRef<HTMLSpanElement>(null);
  const scrollbarRightArrow = useRef<HTMLSpanElement>(null);
  const { styles } = useStyles();

  const manageArrows = (): void => {
    if (!isDefined(filtersRef.current)) return;

    const maxScrollDistance = filtersRef.current.scrollWidth - filtersRef.current.clientWidth - 30;

    if (filtersRef.current.scrollLeft <= 0) {
      scrollbarLeftArrow.current?.classList.add("hidden");
      filtersRef.current.style.marginLeft = '0px';
    } else {
      scrollbarLeftArrow.current?.classList.remove("hidden");
      filtersRef.current.style.marginLeft = '24px';
    }

    if (filtersRef.current.scrollLeft > maxScrollDistance + 24) {
      scrollbarRightArrow.current?.classList.add("hidden");
      filtersRef.current.style.marginRight = '0px';
    } else {
      scrollbarRightArrow.current?.classList.remove("hidden");
      filtersRef.current.style.marginRight = '24px';
    }
  };

  const scrollRight = (): void => {
    if (isDefined(filtersRef.current)) {
      filtersRef.current.scrollLeft += 100;
      manageArrows();
    }
  };

  const scrollLeft = (): void => {
    if (isDefined(filtersRef.current)) {
      manageArrows();
      filtersRef.current.scrollLeft -= filtersRef.current.scrollLeft === 0 ? 200 : 100;
    }
  };

  useEffect(() => {
    manageArrows();

    const handleScroll = (): void => {
      manageArrows();
    };

    const filtersRefCurrent = filtersRef.current;
    if (isDefined(filtersRefCurrent)) {
      manageArrows();
      filtersRefCurrent.addEventListener('scroll', handleScroll);
    }

    return () => {
      if (isDefined(filtersRefCurrent)) {
        filtersRefCurrent.removeEventListener('scroll', handleScroll);
      }
    };
  });

  return (
    <div className={styles.wrapper}>
      <div className={styles.resultCount}>
        {`Filters (${rows} results):`}
      </div>

      <div className={styles.scrollableTagsContainer}>
        <LeftOutlined
          ref={scrollbarLeftArrow}
          className={styles.arrowLeft}
          onClick={scrollLeft}
        />
        <div className={styles.filters} ref={filtersRef}>
          {filters.map(({ columnId }) => {
            return (
              <Tag
                closable
                key={columnId}
                onClose={() => removeColumnFilter?.(columnId)}
                className={styles.tag}
              >
                {columnId}
              </Tag>
            );
          })}
        </div>
        <RightOutlined
          ref={scrollbarRightArrow}
          className={styles.arrowRight}
          onClick={scrollRight}
        />
      </div>

      {filters.length > 1 && (
        <Button
          onClick={clearFilters}
          type="link"
          className={styles.clearAllButton}
        >
          clear all
        </Button>
      )}
    </div>
  );
};
