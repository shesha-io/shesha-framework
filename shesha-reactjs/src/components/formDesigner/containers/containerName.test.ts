import { IConfigurableFormComponent } from '@/providers/form/models';
import { getComponentDisplayName, getContainerName } from './containerName';

const component = (props: Partial<IConfigurableFormComponent>): IConfigurableFormComponent =>
  ({ id: 'c1', type: 'tabs', ...props }) as IConfigurableFormComponent;

describe('getComponentDisplayName', () => {
  it('prefers the component name', () => {
    expect(getComponentDisplayName(component({ componentName: 'tabs1', propertyName: 'details' }))).toBe('tabs1');
  });

  it('falls back to the property name, then the type', () => {
    expect(getComponentDisplayName(component({ propertyName: 'details' }))).toBe('details');
    expect(getComponentDisplayName(component({}))).toBe('tabs');
  });
});

describe('getContainerName', () => {
  it('joins the owner name and the part', () => {
    expect(getContainerName(component({ componentName: 'tabs1' }), 'Details')).toBe('tabs1 > Details');
  });
});
