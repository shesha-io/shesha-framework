import { FC } from 'react';
import { useStyles } from './styles/index.style';

import { isNotEmpty } from '@/utils/nullables';

export interface ICharCounterProps {
  count: number;
  maxLength?: number | undefined;
  error: string | undefined;
}

export const CharCounter: FC<ICharCounterProps> = ({ count, maxLength, error }) => {
  const { styles } = useStyles();

  return (
    <div className={styles.charCounter}>
      {count}
      {isNotEmpty(maxLength) ? `/${maxLength}` : ''}
      {isNotEmpty(error) ? (<span className={styles.errorText}>{error}</span>) : error}
    </div>
  );
};
