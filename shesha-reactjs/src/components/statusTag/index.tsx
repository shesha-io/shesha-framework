import { CSSProperties, FC, useMemo } from 'react';
import { Tag } from 'antd';
import { isNumeric } from '@/utils/string';
import { useStyles } from './styles/styles';
import { isDefined, isNotNullOrWhiteSpace, isNullOrWhiteSpace } from '@/utils/nullables';

export interface IStatusMap {
  code?: number;
  text?: string;
  color?: string;
  override?: string;
}

export interface IStatusMappings {
  mapping?: IStatusMap[];
  default?: IStatusMap;
}

const DEFAULT_STATUS_TAG_MAPPINGS: IStatusMappings = {
  mapping: [
    { code: 1, text: 'Completed', color: '#87d068' },
    { code: 2, text: 'In Progress', color: '#4DA6FF', override: 'Still Busy!' },
    { code: 3, text: 'Overdue', color: '#cd201f' },
    { code: 4, text: 'Pending', color: '#FF7518' },
  ],
  default: { override: 'NOT RECOGNISED', text: 'NOT RECOGNISED', color: '#f50' },
};

export interface IStatusTagProps {
  override?: string | undefined;
  value: number | string | null | undefined;
  color: string;
  mappings?: IStatusMappings | undefined;
  style?: CSSProperties | undefined;
  readOnly?: boolean;
}

export const StatusTag: FC<IStatusTagProps> = ({
  override,
  value,
  color,
  mappings = DEFAULT_STATUS_TAG_MAPPINGS,
  style,
  readOnly = false,
}) => {
  const { styles } = useStyles({ readOnly });
  const memoized = useMemo(() => {
    if (!isNotNullOrWhiteSpace(override) && (typeof value === 'undefined' || value === null) && !color) {
      return {};
    }

    let result = mappings.mapping?.find((item) => {
      const { code, text } = item;

      if (typeof value === 'number' || (typeof (value) === "string" && isNumeric(value))) {
        const computed = Number(value);

        if (computed === code) {
          return item;
        }
      } else if (typeof value === 'string') {
        if (!isNullOrWhiteSpace(text) && isDefined(value.match(text))) {
          return item;
        }
      }

      return null;
    });

    if (!isDefined(result)) {
      result = { ...mappings.default };
    }

    if (isNotNullOrWhiteSpace(override)) {
      result.text = override;
    }

    if (color) {
      result.color = color;
    }

    return result;
  }, [override, value, color, mappings]);

  if (!isNotNullOrWhiteSpace(memoized.color)) {
    return null;
  }

  return (
    <Tag
      className={styles.shaStatusTag}
      color={memoized.color}
      {...(isDefined(style) ? { style } : {})}
    >
      {memoized.text}
    </Tag>
  );
};
