import { createStyles } from '@/styles';

export const useStyles = createStyles(({ css, cx }) => ({
  shaHeaderTitle: cx('sha-header-title', css`
    display: block;
    margin: 0;
    font: inherit;
    color: inherit;
    text-align: inherit;
  `),
}));
