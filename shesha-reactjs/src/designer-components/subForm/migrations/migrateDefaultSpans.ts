/** Spans every Sub Form used to be created with; they forced the nested form's spans over its own and the theme's. */
export const LEGACY_DEFAULT_SPANS = { labelCol: 8, wrapperCol: 16 } as const;

/**
 * Drops spans still on the old creation defaults, so the nested form follows its own spans or the theme's.
 * Spans the user changed are kept.
 */
export const migrateDefaultSpans = <T extends { labelCol?: unknown; wrapperCol?: unknown }>(prev: T): T => {
  if (prev.labelCol !== LEGACY_DEFAULT_SPANS.labelCol || prev.wrapperCol !== LEGACY_DEFAULT_SPANS.wrapperCol) return prev;
  const { labelCol: _labelCol, wrapperCol: _wrapperCol, ...rest } = prev;
  return rest as T;
};
