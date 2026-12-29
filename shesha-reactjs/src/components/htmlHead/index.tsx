import { FC } from 'react';

import { undefinedIfEmpty } from '@/utils/nullables';

const defaultDescription = '';
const defaultOGURL = '';
const defaultOGImage = '';

export interface IHtmlHeadProps {
  readonly title?: string;
  readonly description?: string;
  readonly url?: string;
  readonly ogImage?: string;
}

const HtmlHead: FC<IHtmlHeadProps> = ({ title, description, url, ogImage }) => (
  <head>
    <meta charSet="UTF-8" />
    <title>Demo | {undefinedIfEmpty(title) ?? ('')}</title>
    <meta name="description" content={undefinedIfEmpty(description) ?? (defaultDescription)} />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" sizes="192x192" href="/touch-icon.png" />
    <link rel="apple-touch-icon" href="/touch-icon.png" />
    <link rel="mask-icon" href="/favicon-mask.svg" color="#49B882" />
    <link rel="icon" href="/images/favicon.ico" />
    <meta property="og:url" content={undefinedIfEmpty(url) ?? (defaultOGURL)} />
    <meta property="og:title" content={undefinedIfEmpty(title) ?? ('')} />
    <meta property="og:description" content={undefinedIfEmpty(description) ?? (defaultDescription)} />
    <meta name="twitter:site" content={undefinedIfEmpty(url) ?? (defaultOGURL)} />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:image" content={undefinedIfEmpty(ogImage) ?? (defaultOGImage)} />
    <meta property="og:image" content={undefinedIfEmpty(ogImage) ?? (defaultOGImage)} />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
  </head>
);

export default HtmlHead;
