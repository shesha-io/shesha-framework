import { IShadowValue } from "./interfaces";

import { isDefined, undefinedIfEmpty } from '@/utils/nullables';

export const getShadowStyle = (input?: IShadowValue): React.CSSProperties => {
  if (!isDefined(input)) return {};

  const style: React.CSSProperties = {};
  const { offsetX, offsetY, blurRadius, color, spreadRadius } = input;

  const shadow = `${undefinedIfEmpty(offsetX) ?? (0)}px ${undefinedIfEmpty(offsetY) ?? (0)}px ${undefinedIfEmpty(blurRadius) ?? (0)}px ${undefinedIfEmpty(spreadRadius) ?? (0)}px ${undefinedIfEmpty(color) ?? ('#00000004')}`;

  style.boxShadow = shadow;

  return style;
};

