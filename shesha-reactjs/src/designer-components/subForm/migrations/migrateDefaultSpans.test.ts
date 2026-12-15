import { migrateDefaultSpans } from './migrateDefaultSpans';

describe('migrateDefaultSpans', () => {
  it('drops spans still on the old creation defaults', () => {
    const result = migrateDefaultSpans({ id: 'x', labelCol: 8, wrapperCol: 16 });
    expect(result).toEqual({ id: 'x' });
  });

  it('keeps spans the user changed', () => {
    expect(migrateDefaultSpans({ labelCol: 6, wrapperCol: 18 })).toEqual({ labelCol: 6, wrapperCol: 18 });
    expect(migrateDefaultSpans({ labelCol: 8, wrapperCol: 12 })).toEqual({ labelCol: 8, wrapperCol: 12 });
  });

  it('leaves unset spans alone', () => {
    const model: { id: string; labelCol?: number; wrapperCol?: number } = { id: 'x' };
    expect(migrateDefaultSpans(model)).toEqual({ id: 'x' });
  });
});
