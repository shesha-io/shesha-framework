import { getFormSettingsFormMarkup } from '@/components/formDesigner/formSettings';
import { getComponentDefinitions } from '../defaults/toolboxComponents';
import { EMPTY_FLAT_COMPONENTS_STRUCTURE, FormMarkupWithSettings, ROOT_COMPONENT_KEY } from '../models';
import { componentsTreeToFlatStructure, findComponent, getContextualConfigurableActionGetter, isComponentHidden } from '../utils';
import * as nestedContainers from './custom-containers.json';

import { makeFormBuliderFactory } from '@/form-factory/implementation';
import { IToolboxComponent } from '@/interfaces';

describe('componentsTreeToFlatStructure()', () => {
  const componentDefinitions = getComponentDefinitions();
  const components = Object.fromEntries(getComponentDefinitions());
  const markupCopmponents = (nestedContainers as FormMarkupWithSettings).components;
  const flatStructure = componentsTreeToFlatStructure(components, markupCopmponents);

  it('should not mutate EMPTY_FLAT_COMPONENTS_STRUCTURE', () => {
    expect(EMPTY_FLAT_COMPONENTS_STRUCTURE.allComponents).toEqual({});
    expect(EMPTY_FLAT_COMPONENTS_STRUCTURE.componentRelations).toEqual({});
    expect(EMPTY_FLAT_COMPONENTS_STRUCTURE.parents).toEqual({});
  });

  it('should process wizard steps', () => {
    const step1Property = flatStructure.allComponents["w_5Sr2KY_2o-ksNEk65FV9aQVrT7gS"];
    expect(step1Property).toBeDefined();
  });

  it('should process wizard step footer', () => {
    const step1FooterProperty = flatStructure.allComponents["k1TnC59iWIBpbMd37GdaR1bptdeCSf"];
    expect(step1FooterProperty).toBeDefined();
  });

  it('should point the containers of a component (tabs) at the component', () => {
    const markup = [{
      id: 'tabs1', type: 'tabs', propertyName: 'tabs1',
      tabs: [{ id: 'tab1', title: 'Tab 1', components: [{ id: 'text1', type: 'textField', propertyName: 'text1' }] }],
    }] as unknown as FormMarkupWithSettings['components'];

    const flatStructure = componentsTreeToFlatStructure(components, markup);

    expect(flatStructure.parents['text1']).toBe('tab1');
    expect(flatStructure.parents['tab1']).toBe('tabs1');
    expect(flatStructure.parents['tabs1']).toBe(ROOT_COMPONENT_KEY);
  });

  it('should process nested settings', () => {
    const formSettingsMarkup = getFormSettingsFormMarkup({ fbf: makeFormBuliderFactory(componentDefinitions), removeStyleRouter: true });
    const flatStructure = componentsTreeToFlatStructure(components, (formSettingsMarkup as FormMarkupWithSettings).components);

    const endpointAutocomplete = findComponent(flatStructure, (component) =>
      component.type === 'endpointsAutocomplete' && component.propertyName === 'dataLoadersSettings.gql.staticEndpoint.url',
    );
    expect(endpointAutocomplete).toBeDefined();
  });
});

/*
 * The containers of a component (tabs, columns, wizard steps) lead up to the component, so what is decided by the chain of
 * a component's parents takes the component into account too, in the designer and in a live form.
 */
describe('components inside the containers of a component (a tab of Tabs)', () => {
  const components = Object.fromEntries(getComponentDefinitions());
  const markup = (hidden: boolean): FormMarkupWithSettings['components'] => [{
    id: 'tabs1', type: 'tabs', propertyName: 'tabs1', hidden,
    tabs: [{ id: 'tab1', title: 'Tab 1', components: [{ id: 'text1', type: 'textField', propertyName: 'text1' }] }],
  }] as unknown as FormMarkupWithSettings['components'];

  it('are hidden with the component, so their validation rules are left out', () => {
    expect(isComponentHidden(componentsTreeToFlatStructure(components, markup(true)), 'text1', {})).toBe(true);
    expect(isComponentHidden(componentsTreeToFlatStructure(components, markup(false)), 'text1', {})).toBe(false);
  });

  it('find the configurable actions of the component', () => {
    const action = { name: 'refresh', owner: 'tabs1' };
    const getComponent = (type: string): IToolboxComponent | undefined =>
      type === 'tabs' ? ({ type, actions: [action] } as unknown as IToolboxComponent) : undefined;
    const getAction = getContextualConfigurableActionGetter(componentsTreeToFlatStructure(components, markup(false)), getComponent);

    expect(getAction({ componentId: 'text1', owner: 'tabs1', name: 'refresh' })).toBe(action);
  });
});
