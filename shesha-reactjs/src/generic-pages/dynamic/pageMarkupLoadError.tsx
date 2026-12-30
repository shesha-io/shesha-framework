import { ValidationErrors } from '@/components/validationErrors';
import { MarkupLoadingErrorRenderProps } from '@/components/configurableForm/models';
import { getFormForbiddenMessage } from '@/providers/configurationItemsLoader/utils';
import { App, Button, Result } from 'antd';
import Link from 'next/link';
import { FC, useEffect } from 'react';

import { isDefined } from '@/utils/nullables';

export const PageMarkupLoadingError: FC<MarkupLoadingErrorRenderProps> = ({ formId, markupLoadingState }) => {
  const { notification } = App.useApp();

  useEffect(() => {
    if (markupLoadingState.status === 'failed' && isDefined(markupLoadingState.error)) {
      notification.error({
        message: 'Sorry! An error occurred.',
        icon: null,
        description: <ValidationErrors error={markupLoadingState.error} renderMode="raw" />,
      });
    }
  }, [notification, markupLoadingState]);

  return (
    <>
      {markupLoadingState.error?.code === 404 && (
        <Result
          status="404"
          style={{ height: '100vh - 55px' }}
          title="404"
          subTitle="Sorry, the page you visited does not exist."
          extra={(
            <Button type="primary">
              <Link href="/">
                Back Home
              </Link>
            </Button>
          )}
        />
      )}
      {(markupLoadingState.error?.code === 401 || markupLoadingState.error?.code === 403) && (
        <Result
          status="403"
          style={{ height: '100vh - 55px' }}
          title="403"
          subTitle={getFormForbiddenMessage(formId)}
          extra={(
            <Button type="primary">
              <Link href="/">
                Back Home
              </Link>
            </Button>
          )}
        />
      )}
    </>
  );
};
