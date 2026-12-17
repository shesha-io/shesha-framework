import type { ContentType, ITextComponentProps } from '@/designer-components/text/models';
import type { IFontValue } from '@/designer-components/_settings/utils/font/interfaces';
import type { IStyleValue } from '@/providers/form/models';

type ITextDeviceStyles = IStyleValue & { contentType?: ContentType | undefined };

export type IPreviewSampleText = ITextComponentProps & { desktop?: ITextDeviceStyles | undefined };

const SAMPLE_TEXT_FONT: IFontValue = { color: '#000' };

// Plain black: the preview shows the container, not the theme's Text colour.
export const getPreviewSampleText = (id: string, parentId: string, content = 'Content'): IPreviewSampleText => ({
  type: 'text',
  id,
  componentName: id,
  propertyName: id,
  parentId,
  hidden: false,
  content,
  contentType: 'custom',
  font: SAMPLE_TEXT_FONT,
  desktop: { contentType: 'custom', font: SAMPLE_TEXT_FONT },
  version: 'latest',
});
