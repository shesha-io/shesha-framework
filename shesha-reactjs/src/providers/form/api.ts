import { IToolboxComponents } from '@/interfaces';
import { IPropertyMetadata } from '@/interfaces/metadata';
import {
  FormIdentifier,
  IComponentsDictionary,
  IFlatComponentsStructure,
  IFormSettings,
  isConfigurableFormComponent,
} from './models';
import { isDefined, isNullOrWhiteSpace } from '@/utils';


/**
 * Form configuration DTO
 */
export interface FormConfigurationDto {
  id?: string;
  /**
   * Form path/id is used to identify a form
   */
  moduleId?: string | null;
  /**
   * Form name
   */
  name?: string | null;
  /**
   * Label
   */
  label?: string | null;
  /**
   * Description
   */
  description?: string | null;
  /**
   * Markup in JSON format
   */
  markup?: string | null;
  /**
   * Type of the form model
   */
  modelType?: string | null;
  /**
   * Version number
   */
  versionNo?: number;
  /**
   * Version status
   */
  versionStatus?: number;
  /**
   * Cache MD5, is used for client-side caching
   */
  cacheMd5?: string | null;
  /**
   * Generation logic type name
   */
  generationLogicTypeName?: string | null;
}

interface IFormFetcherProps {
  lazy: boolean;
}
export type UseFormConfigurationArgs = {
  formId: FormIdentifier | undefined;
} & IFormFetcherProps;

export interface FormInfo {
  id?: string;
  name?: string;
  module?: string;
  flatStructure: IFlatComponentsStructure;
  settings: IFormSettings;
}

// just for intrenal use
interface IFieldData {
  name: string;
  child: IFieldData[];
  property: IPropertyMetadata | undefined;
}

export const filterDataByOutputComponents = <TData extends object = object>(
  data: TData,
  components: IComponentsDictionary,
  toolboxComponents: IToolboxComponents,
): Partial<TData> => {
  // TODO: AS please review this code, most probably we have another function that handles dot notation as well
  const newData = { ...data };
  for (const key in components) {
    if (components.hasOwnProperty(key)) {
      const component = components[key];
      if (isConfigurableFormComponent(component) && !isNullOrWhiteSpace(component.propertyName) &&
        component.type &&
        data.hasOwnProperty(component.propertyName)) {
        const componentType = toolboxComponents[component.type];
        if (!isDefined(componentType) || componentType.isOutput !== true)
          delete newData[component.propertyName as keyof typeof newData];
      }
    }
  }

  return newData;
};

export const gqlFieldsToString = (fields: IFieldData[]): string => {
  const resf = (items: IFieldData[]): string => {
    let s = '';
    items.forEach((item) => {
      if (!(isDefined(item.property) ||
        item.name === 'id' ||
        item.name === '_className' ||
        item.name === '_displayName'
      )) return;
      s += s ? ',' + item.name : item.name;
      if (item.child.length > 0) {
        s += '{' + resf(item.child) + '}';
      }
    });

    return s;
  };

  return resf(fields);
};
