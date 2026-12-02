import { IConfigurableFormComponent } from '@/providers/form/models';
import Sortable from 'sortablejs';
import { getComponentDisplayName, getContainerName, getDropContainerId } from './containerFrame';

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

describe('getDropContainerId', () => {
  const moveInto = (parent: HTMLElement): Sortable.MoveEvent => {
    const list = document.createElement('div');
    parent.appendChild(list);
    return { to: list } as unknown as Sortable.MoveEvent;
  };

  it('reads the id from the drop list\'s parent', () => {
    const host = document.createElement('div');
    host.setAttribute('data-sha-c-id', 'tab1');
    expect(getDropContainerId(moveInto(host))).toBe('tab1');
  });

  it('is empty when the parent has no id', () => {
    expect(getDropContainerId(moveInto(document.createElement('div')))).toBe('');
  });
});
