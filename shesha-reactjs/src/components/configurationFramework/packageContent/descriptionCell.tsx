import { EyeOutlined } from '@ant-design/icons';
import { FC } from 'react';
import * as React from 'react';
import { PackageItemDto } from '../itemsImport/models';
import { Popover, Typography } from 'antd';
import { useTheme } from 'antd-style';

import { isNotEmpty } from '@/utils/nullables';

const { Text } = Typography;

export interface IStatusCellProps {
  row: PackageItemDto;
}

const ItemCard = ({ row }: IStatusCellProps): React.JSX.Element => {
  return (
    <div>
      <div>
        <Text type="secondary">Label: </Text>
        {row.label}
      </div>
      {isNotEmpty(row.description) ? ((
        <div>
          <Text type="secondary">Descriprion: </Text>
          {row.description}
        </div>
      )) : row.description}
    </div>
  );
};

export const DescriptionCell: FC<IStatusCellProps> = ({ row }) => {
  const theme = useTheme();
  return (
    <div>
      <Popover content={<ItemCard row={row} />}>
        <EyeOutlined style={{ color: theme.colorPrimary }} />
      </Popover>
    </div>
  );
};
