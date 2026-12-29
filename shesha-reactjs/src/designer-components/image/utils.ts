import { IStyleValue } from "@/providers/form/models";
import { IImageProps } from "./interfaces";

import { undefinedIfEmpty } from '@/utils/nullables';

export const defaultStyles = (prev: IImageProps): IStyleValue => {
  const { borderColor, borderRadius, borderType } = prev;
  const borderWidth = "borderWidth" in prev && typeof (prev.borderWidth) === "string" ? prev.borderWidth : undefined;
  return {
    border: {
      radiusType: 'all', borderType: 'all',
      border: {
        all: { width: undefinedIfEmpty(borderWidth) ?? ('1px'), style: undefinedIfEmpty(borderType) ?? ('none'), color: borderColor },
      },
      radius: { all: borderRadius },
    },
    dimensions: { width: '100%', height: 'auto', minHeight: '0px', maxHeight: 'auto', minWidth: '0px', maxWidth: 'auto' },
  };
};
