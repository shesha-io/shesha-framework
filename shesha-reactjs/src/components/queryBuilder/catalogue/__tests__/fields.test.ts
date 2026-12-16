import { IProperty } from '@/providers/queryBuilder/models';
import { findField, findProperty } from '../fields';

const property = (propertyName: string, dataType: string, children: IProperty[] = []): IProperty => ({
  propertyName,
  dataType,
  label: propertyName,
  visible: true,
  childProperties: children,
});

const fields: IProperty[] = [
  property('firstName', 'string'),
  property('address', '!struct', [property('address.town', 'string')]),
  property('Boxfusion', '!struct', [
    property('SheshaFunctionalTests', '!struct', [
      property('PersonAge18PlusSpecification', 'specification'),
    ]),
  ]),
];

describe('findProperty', () => {
  it('finds a top-level property and a nested property by its full path', () => {
    expect(findProperty(fields, 'firstName')?.propertyName).toBe('firstName');
    expect(findProperty(fields, 'address.town')?.propertyName).toBe('address.town');
  });

  it('finds a specification through its namespace containers', () => {
    const spec = findProperty(fields, 'Boxfusion.SheshaFunctionalTests.PersonAge18PlusSpecification');
    expect(spec?.dataType).toBe('specification');
  });

  it('returns undefined for unknown paths', () => {
    expect(findProperty(fields, 'Boxfusion.SheshaFunctionalTests.Nope')).toBeUndefined();
    expect(findProperty(fields, 'nope.nada')).toBeUndefined();
  });
});

describe('findField', () => {
  it('maps a specification to the specification kind', () => {
    expect(findField(fields, 'Boxfusion.SheshaFunctionalTests.PersonAge18PlusSpecification')?.kind).toBe('specification');
  });
});
