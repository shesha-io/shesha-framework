import { createStyles, sheshaStyles } from '@/styles';


export const useStyles = createStyles(({ css, cx }, { readOnly }: { readOnly?: boolean }) => {
  const shaStatusTag = cx("sha-status-tag", css`
    text-transform: uppercase;
    text-align: center;
    align-self: center;
    margin: ${readOnly === true ? '0 ' + sheshaStyles.paddingLG + 'px' : '0'} !important;
  `);
  return {
    shaStatusTag,
  };
});
