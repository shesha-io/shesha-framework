import ConditionalWrap from "@/components/conditionalWrapper";
import { throwError } from "@/utils/errors";
import { isDefined } from "@/utils/nullables";
import { createNamedContext } from "@/utils/react";
import { PropsWithChildren, useContext, useId, useMemo } from "react";
import * as React from "react";
import { SheshaCommonContexts } from "../dataContextManager/models";
import { IFormApi } from "../form/formApi";
import ValidateProvider from "../validateProvider";
import { DataContextManager } from "../dataContextManager";
import { DataContextProvider, IDataContextProviderProps } from "../dataContextProvider";
import { useShaFormInstanceOrUndefined } from "../form/providers/shaFormProvider";
import { FormMode, IConfigurableFormComponent, IFlatComponentsStructure, isConfigurableFormComponent } from "../form/models";
import ComponentApiProvider from "../componentApi/provider";
import { IComponentApi } from "../componentApi/model";
import { firstNonEmptyString } from "@/utils/string";
import { FormFlatMarkupProvider } from "../form/providers/formMarkupProvider";
import { ConfigurableActionDispatcherProvider } from "../configurableActionsDispatcher";
import { DatasetManager } from "../datasetManager";

export interface IParentProviderStateContext<Values extends object = object> {
  id: string;
  formMode?: FormMode | undefined;
  context?: string | undefined;
  model: Values;
  formFlatMarkup?: IFlatComponentsStructure | undefined;
  formApi?: IFormApi<Values> | undefined;
  parent?: IParentProviderStateContext<Values> | undefined;
  getChildComponents: (componentId: string) => IConfigurableFormComponent[];
}

export interface IParentProviderProps<TValue extends object = object> {
  name?: string | undefined;
  formMode?: FormMode | undefined;
  context?: string | undefined;
  model: TValue | null | undefined;
  formFlatMarkup?: IFlatComponentsStructure | undefined;
  formApi?: IFormApi<TValue> | undefined;
  isScope?: boolean | undefined;
  addContext?: boolean | undefined;
  contextProps?: IDataContextProviderProps<object> | undefined;
  /** Scoped component API instance to expose to children instead of creating a new one */
  componentApi?: IComponentApi | undefined;
}

const ParentProviderStateContext = createNamedContext<IParentProviderStateContext>(
  {
    id: '',
    model: {},
    getChildComponents: () => [],
  },
  "ParentProviderStateContext");

export const useParentOrUndefined = (): IParentProviderStateContext | undefined => useContext(ParentProviderStateContext);

export const useParent = (): IParentProviderStateContext => useParentOrUndefined() ?? throwError("useParent must be used within a ParentProvider");

const getChildComponents = (formFlatMarkup: IFlatComponentsStructure, componentId: string): IConfigurableFormComponent[] => {
  if (isDefined(formFlatMarkup)) {
    const childIds = formFlatMarkup.componentRelations[componentId];
    if (!childIds) return [];
    const components: IConfigurableFormComponent[] = [];
    childIds.forEach((childId) => {
      if (isConfigurableFormComponent(formFlatMarkup.allComponents[childId]))
        components.push(formFlatMarkup.allComponents[childId]);
    });
    return components;
  }
  return [];
};

const ParentProvider = <TValue extends object = object>(props: PropsWithChildren<IParentProviderProps<TValue>>): React.ReactElement => {
  const {
    children,
    model,
    formMode,
    context,
    formFlatMarkup,
    formApi,
    isScope = false,
    addContext = true,
    componentApi,
  } = props;

  const form = useShaFormInstanceOrUndefined();
  const parent = useParentOrUndefined();
  const id = useId();

  const formModeLocal = formMode ?? parent?.formMode;
  const formFlatMarkupLocal = formFlatMarkup ?? (isScope ? form?.flatStructure : parent?.formFlatMarkup);
  const formApiLocal = formApi ?? (isScope ? form?.getPublicFormApi() : parent?.formApi);
  const contextLocal = context ?? parent?.context;

  const value = useMemo((): IParentProviderStateContext => {
    return {
      id,
      formMode: formModeLocal ?? "readonly",
      context: contextLocal,
      formFlatMarkup: formFlatMarkupLocal,
      formApi: formApiLocal as IFormApi<object>,
      model: { ...parent?.model, ...model },
      parent,
      getChildComponents: (id) => formFlatMarkupLocal ? getChildComponents(formFlatMarkupLocal, id) : [],
    };
  }, [
    id,
    formModeLocal,
    contextLocal,
    formFlatMarkupLocal,
    formApiLocal,
    model,
    parent,
  ]);

  const apiId = firstNonEmptyString(props.name, id);
  const contextProps: IDataContextProviderProps<object> | undefined = addContext && !props.contextProps
    ? { id: SheshaCommonContexts.FormContext, name: SheshaCommonContexts.FormContext, type: "form", webStorageType: "sessionStorage", description: `${apiId}` }
    : props.contextProps;

  return (
    <ConditionalWrap
      condition={isScope}
      wrap={(children: React.ReactNode) => {
        return (
          <DatasetManager>
            <ComponentApiProvider id={apiId} instance={componentApi}>
              <ValidateProvider>
                <DataContextManager id={id}>
                  <ConfigurableActionDispatcherProvider>
                    <FormFlatMarkupProvider markup={formFlatMarkupLocal ?? { allComponents: {}, componentRelations: {}, parents: {} }}>
                      {addContext && contextProps
                        ? <DataContextProvider {...contextProps}>{children}</DataContextProvider>
                        : children}
                    </FormFlatMarkupProvider>
                  </ConfigurableActionDispatcherProvider>
                </DataContextManager>
              </ValidateProvider>
            </ComponentApiProvider>
          </DatasetManager>
        );
      }}
    >
      <ParentProviderStateContext.Provider value={value}>
        {children}
      </ParentProviderStateContext.Provider>
    </ConditionalWrap>
  );
};

export default ParentProvider;
