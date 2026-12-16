import { IProperty } from '@/providers/queryBuilder/models';
import { QueryField } from '../fields';
import { resolveCustomWidget } from '../../ui/editors/customWidgets';

const property = (overrides: Partial<IProperty> = {}): IProperty => ({
  propertyName: 'firstName',
  dataType: 'string',
  label: 'First Name',
  visible: true,
  childProperties: [],
  ...overrides,
});

const fieldFor = (prop: IProperty, kind: QueryField['kind'] = 'text', settings: QueryField['settings'] = {}): QueryField => ({
  path: prop.propertyName,
  label: prop.label,
  kind,
  property: prop,
  settings,
});

const widget = { factory: (): null => null };

describe('resolveCustomWidget', () => {
  it('returns nothing without a registry or when nothing matches', () => {
    expect(resolveCustomWidget(fieldFor(property()), undefined)).toBeUndefined();
    expect(resolveCustomWidget(fieldFor(property()), { somethingElse: widget })).toBeUndefined();
  });

  it('overriding a built-in widget name catches fields of that kind', () => {
    expect(resolveCustomWidget(fieldFor(property()), { text: widget })?.widget).toBe(widget);
    expect(resolveCustomWidget(fieldFor(property({ dataType: 'number' }), 'number'), { number: widget })?.widget).toBe(widget);
  });

  it('preferWidgets on the property wins over the kind default', () => {
    const prop = property({ preferWidgets: ['workflowState'] });
    const registry = { workflowState: widget, text: { factory: (): string => 'default' } };
    expect(resolveCustomWidget(fieldFor(prop), registry)?.widget).toBe(widget);
  });

  it('honours toQueryBuilderField metadata overrides and carries their fieldSettings', () => {
    const metadata = {
      path: 'firstName',
      dataType: 'string',
      toQueryBuilderField: () => ({ type: 'workflowState', fieldSettings: { listId: 'states' } }),
    };
    const prop = property();
    const resolved = resolveCustomWidget(fieldFor(prop, 'text', { propertyMetadata: metadata }), { workflowState: widget });
    expect(resolved?.widget).toBe(widget);
    expect(resolved?.fieldSettings).toEqual({ listId: 'states' });
  });

  it('honours a convert override on the property itself', () => {
    const prop = { ...property(), convert: () => ({ preferWidgets: ['workflowState'] }) };
    expect(resolveCustomWidget(fieldFor(prop), { workflowState: widget })?.widget).toBe(widget);
  });

  it('ignores registry entries that are not widget definitions', () => {
    expect(resolveCustomWidget(fieldFor(property()), { text: { notAFactory: true } })).toBeUndefined();
  });
});
