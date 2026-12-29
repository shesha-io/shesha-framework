import * as React from 'react';
import { Typography } from 'antd';
import { useStyles } from './styles/styles';
import { ShaIcon, IconType } from '../shaIcon';

import { isNotEmpty } from '@/utils/nullables';

const { Title, Paragraph } = Typography;

export interface IEmptyStateProps {
  noDataIcon?: string | undefined;
  noDataText?: string | undefined;
  noDataSecondaryText?: string | undefined;
}

const EmptyState: React.FC<IEmptyStateProps> = ({ noDataIcon, noDataText, noDataSecondaryText }) => {
  const { styles } = useStyles();

  return (
    <div className={styles.shaGlobalEmptyState}>
      {isNotEmpty(noDataIcon) ? (<ShaIcon className="sha-icon" iconName={noDataIcon as IconType} />) : noDataIcon}
      <Title level={4} className="no-data-title">{noDataText}</Title>
      <Paragraph className="no-data-paragraph">{noDataSecondaryText}</Paragraph>
    </div>
  );
};

export default EmptyState;
