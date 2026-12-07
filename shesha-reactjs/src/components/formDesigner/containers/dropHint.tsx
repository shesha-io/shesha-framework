import { FC } from 'react';
import { useStyles } from '../styles/styles';

/** Shown in an empty container of the designer, where a component can be dropped. */
export const DropHint: FC = () => {
  const { styles } = useStyles();

  return (
    <div className={styles.shaDropHintContainer}>
      <div className={styles.shaDropHint}>Drag and Drop form component</div>
    </div>
  );
};
