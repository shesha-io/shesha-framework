import classNames from 'classnames';
import NodeOrFuncRenderer, { ReactNodeOrFunc } from '@/components/nodeOrFuncRenderer';
import { CSSProperties, FC, PropsWithChildren, ReactElement, useEffect, useMemo } from 'react';
import * as React from 'react';
import { IHtmlHeadProps } from '@/components/htmlHead';
import { Layout } from 'antd';
import { FormFullName, useTheme } from '@/providers';
import { withAuth } from '@/hocs';
import { useStyles } from './styles';
import { ConfigurableForm } from '../configurableForm';
import { FOOTER_CONFIGURATION, HEADER_CONFIGURATION } from '../mainLayout/constant';

import { isNotEmpty, isNotNullOrWhiteSpace } from '@/utils/nullables'; ;

const { Content, Footer } = Layout;

export interface IHorizontalLayoutProps extends IHtmlHeadProps {
  breadcrumb?: ReactNodeOrFunc;
  style?: CSSProperties;
  contentStyle?: CSSProperties;
  layoutBackgroundStyle?: CSSProperties;
  headerStyle?: CSSProperties;
  footerStyle?: CSSProperties;
  headerFormId?: FormFullName;
  footerFormId?: FormFullName;
  footer?: ReactNodeOrFunc;
  heading?: ReactNodeOrFunc;
  fixHeading?: boolean;
  showHeading?: boolean;
  noPadding?: boolean;
}

const DefaultHorizontalLayout: FC<PropsWithChildren<IHorizontalLayoutProps>> = (props) => {
  const {
    title,
    breadcrumb,
    children,
    style,
    contentStyle,
    layoutBackgroundStyle = {},
    footerStyle,
    headerFormId,
    footerFormId,
    heading,
    fixHeading = false,
    showHeading = true,
    noPadding = false,
    footer,
  } = props;

  const { theme: themeFromStorage } = useTheme();
  const { styles } = useStyles();

  useEffect(() => {
    if (!!isNotNullOrWhiteSpace(title)) document.title = title;
  }, [title]);

  const hasHeading = useMemo(() => {
    return Boolean(heading);
  }, [heading]);

  const isFixedHeading = useMemo(() => {
    return fixHeading && ((isNotNullOrWhiteSpace(title) && showHeading) || Boolean(heading));
  }, [heading, title, showHeading, fixHeading]);


  const headingClass = {
    'fixed-heading': isFixedHeading,
  };

  return (
    <Layout style={style} className={styles.horizontalLayout}>
      <div>
        <ConfigurableForm
          mode="readonly"
          formId={headerFormId ?? HEADER_CONFIGURATION}
          showFormInfoOverlay={false}
          showDataLoadingIndicator={false}
          showMarkupLoadingIndicator={false}
        />
      </div>


      <Content className={styles.content} style={contentStyle}>
        <NodeOrFuncRenderer>
          {breadcrumb}
        </NodeOrFuncRenderer>
        <div
          className={classNames(styles.layoutBackground, headingClass, {
            [styles.layoutBackgroundNoPadding]: noPadding,
          })}
          style={{ ...layoutBackgroundStyle, background: themeFromStorage.layoutBackground }}
        >
          {(hasHeading || isFixedHeading) && (
            <div className={isFixedHeading ? 'fixed-heading-wrapper' : 'heading-wrapper'}>
              {Boolean(heading) ? (
                <NodeOrFuncRenderer>{heading}</NodeOrFuncRenderer>
              ) : (
                isNotEmpty(title) ? (showHeading && (<h2>{title}</h2>)) : title
              )}
            </div>
          )}
          {children}
        </div>
      </Content>

      <Footer className={styles.footer} style={footerStyle}>
        {Boolean(footer) ? (
          <NodeOrFuncRenderer>{footer}</NodeOrFuncRenderer>
        ) : (
          <ConfigurableForm
            mode="readonly"
            formId={footerFormId ?? FOOTER_CONFIGURATION}
            showFormInfoOverlay={false}
            showDataLoadingIndicator={false}
            showMarkupLoadingIndicator={false}
          />
        )}
      </Footer>
    </Layout>
  );
};


export const getHorizontalLayout = (page: ReactElement): React.JSX.Element => {
  const AuthedLayout: FC<PropsWithChildren<IHorizontalLayoutProps>> = withAuth(DefaultHorizontalLayout);
  return (
    <AuthedLayout noPadding>
      <>{page}</>
    </AuthedLayout>
  );
};

export default withAuth(DefaultHorizontalLayout);
