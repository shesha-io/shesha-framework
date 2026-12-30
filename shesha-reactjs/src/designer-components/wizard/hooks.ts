import { componentsTreeToFlatStructure, executeScriptSync, useAvailableConstantsData } from '@/providers/form/utils';
import { getStepDescritpion, getWizardStep } from './utils';
import { IActionExecutionContext, IConfigurableActionConfiguration } from '@/interfaces/configurableAction';
import { IConfigurableFormComponent, isConfigurableFormComponent, useForm, useSheshaApplication, ShaForm } from '@/providers';
import { IWizardComponentProps, IWizardStepProps } from './models';
import { useConfigurableActionImplementation } from '@/providers/configurableActionsDispatcher';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDeepCompareMemo } from '@/hooks';
import { useFormExpression } from '@/hooks';
import { useFormDesignerComponents } from '@/providers/form/hooks';
import { useValidator } from '@/providers/validateProvider';
import { useClosestModal, useDynamicModals } from '@/providers/dynamicModal';
import { isDefined, isNotNullOrWhiteSpace, isNullOrWhiteSpace } from '@/utils/nullables';
import { isNonEmptyArray } from '@/utils/array';
import { ValidateErrorEntity } from '../..';
import { Back, Cancel, Close, Done, Next, ResetSteps, Validate } from './configurableActions';

interface IWizardComponent {
  back: () => void;
  close: () => void;
  components: IConfigurableFormComponent[] | undefined;
  current: number;
  currentStep: IWizardStepProps | undefined;
  cancel: () => void;
  done: () => void;
  content: (description: string, index: number) => string;
  executeBooleanExpression: (expression: string | undefined | null, returnBoolean?: boolean) => boolean;
  next: () => void;
  reset: () => void;
  setStep: (stepIndex: number) => void;
  visibleSteps: IWizardStepProps[];
}

type IValidatable = IActionExecutionContext & { validate: (() => Promise<void>) | undefined };

const getDefaultStepIndex = (tabs: IWizardStepProps[], i: number | string | undefined): number => {
  if (typeof (i) === 'number' && i >= 0 && tabs.length > i)
    return i;

  if (typeof (i) === 'string') {
    const index = tabs.findIndex((item) => item.id === i);
    if (index > -1)
      return index;
  }

  return 0;
};

export const useWizard = (model: IWizardComponentProps): IWizardComponent => {
  const { anyOfPermissionsGranted } = useSheshaApplication();
  const allData = useAvailableConstantsData({ topContextId: 'ctx_' + model.id });
  const toolbox = useFormDesignerComponents();
  const validator = useValidator(false);
  const closestModal = useClosestModal();
  const { closeModal } = useDynamicModals();

  const formMode = useForm().formMode;

  const { executeActionViaPayload } = useFormExpression();

  const executeBooleanExpression = (expression: string | undefined | null, returnBoolean = true): boolean => {
    if (isNullOrWhiteSpace(expression)) return returnBoolean;
    const evaluated = executeScriptSync(expression, allData);
    return typeof evaluated === 'boolean' ? evaluated : true;
  };

  const {
    componentName,
    id: actionsOwnerId,
    steps: tabs,
    defaultActiveStep = 0,
    showStepStatus = false,
    sequence,
  } = model;
  const actionOwnerName = componentName ?? "";

  const [current, setCurrent] = useState(() => {
    return getDefaultStepIndex(tabs, defaultActiveStep);
  });

  const { componentRelations, allComponents } = ShaForm.useMarkup();

  const visibleSteps = useDeepCompareMemo(
    () =>
      tabs
        .filter(({ customVisibility, permissions }) => {
          const granted = anyOfPermissionsGranted(permissions ?? ([]));
          const isVisibleByCondition = executeBooleanExpression(customVisibility, true);

          return !((!granted || !isVisibleByCondition) && formMode !== 'designer');
        })
        .map((step) => {
          // Get footer id - use existing or generate fallback
          const footerId = step.stepFooter?.id ?? (step.hasCustomFooter === true ? `${step.id}_footer` : undefined);

          if (step.hasCustomFooter === true && isNotNullOrWhiteSpace(footerId)) {
            const footerComponentIds = componentRelations[footerId] ?? ([]);
            const footerComponents = footerComponentIds
              .map((id) => allComponents[id])
              .filter(isConfigurableFormComponent);

            return {
              ...step,
              stepFooter: {
                ...step.stepFooter,
                id: footerId,
                components: footerComponents,
              },
            };
          }
          return step;
        }),
    [tabs, formMode, componentRelations, allComponents],
  );

  const currentStep = visibleSteps[current];
  const components = currentStep?.components;

  const collectFieldNames = useCallback((comps: IConfigurableFormComponent[] | undefined): string[][] => {
    if (!isDefined(comps)) return [];
    const flat = componentsTreeToFlatStructure(toolbox, comps);
    const properties: string[][] = [];
    for (const comp in flat.allComponents)
      if (Object.hasOwn(flat.allComponents, comp)) {
        const component = flat.allComponents[comp];
        if (isConfigurableFormComponent(component) && isNotNullOrWhiteSpace(component.propertyName) && !isNotNullOrWhiteSpace(component.context))
          properties.push(component.propertyName.split("."));
      }
    return properties;
  }, [toolbox]);

  const componentsNames = useMemo(() => collectFieldNames(components), [components, collectFieldNames]);

  // Resolve a step's custom-footer components from the flat markup (mirrors visibleSteps)
  const resolveFooterComponents = useCallback((step: IWizardStepProps): IConfigurableFormComponent[] => {
    const footerId = step.stepFooter?.id ?? (step.hasCustomFooter === true ? `${step.id}_footer` : undefined);
    if (!(step.hasCustomFooter === true) || !isNotNullOrWhiteSpace(footerId)) return [];
    return (componentRelations[footerId] ?? ([]))
      .map((id) => allComponents[id])
      .filter(isConfigurableFormComponent);
  }, [componentRelations, allComponents]);

  // Field name paths across every step (including custom-footer fields), used to reset step data on reset()
  const allStepsFieldNames = useMemo(
    () => tabs.flatMap((step) => [
      ...collectFieldNames(step.components),
      ...collectFieldNames(resolveFooterComponents(step)),
    ]),
    [tabs, collectFieldNames, resolveFooterComponents],
  );

  var formInstance = allData.form?.formInstance;
  useEffect(() => {
    if (isDefined(validator))
      validator.registerValidator({
        id: model.id,
        validate: () => {
          return isDefined(formInstance)
            ? formInstance.validateFields(componentsNames, { recursive: false })
              .then(() => {

              })
              .catch((e: ValidateErrorEntity) => {
                if (isNonEmptyArray(e.errorFields))
                  throw e;
              })
            : Promise.resolve();
        },
      });
  }, [model.id, componentsNames, formInstance, validator]);

  const argumentsEvaluationContext = { ...allData, fieldsToValidate: componentsNames, validate: validator?.validate };

  useEffect(() => {
    setCurrent(getDefaultStepIndex(tabs, defaultActiveStep));
  }, [defaultActiveStep, tabs]);

  useEffect(() => {
    const actionConfiguration = currentStep?.onBeforeRenderActionConfiguration;

    if (isDefined(actionConfiguration)) {
      executeActionViaPayload({
        actionConfiguration: actionConfiguration,
        argumentsEvaluationContext,
      });
    }
    // TODO V1: move to event handlers
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep]);

  const onAfterCallback = (callback: () => void, after?: () => void): void => {
    try {
      callback();
    } finally {
      if (isDefined(after)) after();
    }
  };

  const successCallback = (type: 'back' | 'next' | 'reset'): void => {
    setTimeout(() => {
      const step = getWizardStep(visibleSteps, current, type);

      if (step >= 0 && step !== current) {
        setCurrent(step);
      }
    }, 100); // It is necessary to have time to complete a request
  };

  /// NAVIGATION
  const executeActionIfConfigured = (
    beforeAccessor: (step: IWizardStepProps) => IConfigurableActionConfiguration | undefined,
    afterAccessor: (step: IWizardStepProps) => IConfigurableActionConfiguration | undefined,
    success?: (actionResponse: unknown) => void,
  ): void => {
    if (isNullOrWhiteSpace(formMode) || formMode === 'designer') {
      if (isDefined(success)) success(null);
      return;
    }

    const beforeAction = isDefined(currentStep) ? beforeAccessor(currentStep) : undefined;

    const successFunc = (response: unknown): void => {
      onAfterCallback(
        () => {
          if (isDefined(success)) success(response);
        },
        () => {
          if (!isDefined(currentStep))
            return;
          const afterAction = afterAccessor(currentStep);
          if (isDefined(afterAction))
            executeActionViaPayload({
              actionConfiguration: afterAction,
              argumentsEvaluationContext,
            });
        },
      );
    };

    if (!isNotNullOrWhiteSpace(beforeAction?.actionName)) {
      successFunc(null);
      return;
    }

    executeActionViaPayload({
      actionConfiguration: beforeAction,
      argumentsEvaluationContext,
      success: successFunc,
    });
  };

  const next = (): void => {
    try {
      if (current < tabs.length - 1) {
        executeActionIfConfigured(
          (tab) => tab.beforeNextActionConfiguration,
          (tab) => tab.afterNextActionConfiguration,
          () => successCallback('next'),
        );
      }
    } catch (errInfo) {
      console.error("Couldn't Proceed", errInfo);
    }
  };

  const back = (): void => {
    if (current > 0)
      executeActionIfConfigured(
        (tab) => tab.beforeBackActionConfiguration,
        (tab) => tab.afterBackActionConfiguration,
        () => successCallback('back'),
      );
  };

  const close = (): void => {
    if (isDefined(closestModal)) {
      closeModal(closestModal.id);
    }
  };

  const cancel = (): void =>
    executeActionIfConfigured(
      (tab) => tab.beforeCancelActionConfiguration,
      (tab) => tab.afterCancelActionConfiguration,
      () => close(),
    );

  const done = (): void => {
    try {
      executeActionIfConfigured(
        (tab) => tab.beforeDoneActionConfiguration,
        (tab) => tab.afterDoneActionConfiguration,
      );
    } catch (errInfo) {
      console.error("Couldn't Proceed", errInfo);
    }
  };

  const reset = (): void => {
    // Clear the data entered across every step, resetting fields to their initial values
    if (isDefined(formInstance) && isNonEmptyArray(allStepsFieldNames))
      formInstance.resetFields(allStepsFieldNames);
    successCallback('reset');
  };

  const setStep = (stepIndex: number): void => {
    if (stepIndex < 0 || stepIndex >= visibleSteps.length)
      throw `Step with index ${stepIndex} is not available`;
    setCurrent(stepIndex);
  };

  // #region configurable actions
  const actionDependencies = [actionOwnerName, actionsOwnerId, current];

  useConfigurableActionImplementation(actionsOwnerId, Back, {
    owner: actionOwnerName,
    executer: () => {
      back();
      return Promise.resolve();
    },
  }, actionDependencies);

  useConfigurableActionImplementation(actionsOwnerId, Next, {
    owner: actionOwnerName,
    executer: () => {
      next();
      return Promise.resolve();
    },
  }, actionDependencies);

  useConfigurableActionImplementation(actionsOwnerId, Cancel, {
    owner: actionOwnerName,
    executer: () => {
      cancel();
      return Promise.resolve();
    },
  }, actionDependencies);

  useConfigurableActionImplementation(actionsOwnerId, Close, {
    owner: actionOwnerName,
    executer: () => {
      close();
      return Promise.resolve();
    },
  }, actionDependencies);

  useConfigurableActionImplementation(actionsOwnerId, Done, {
    owner: actionOwnerName,
    executer: () => {
      done();
      return Promise.resolve();
    },
  }, actionDependencies);

  useConfigurableActionImplementation(actionsOwnerId, ResetSteps, {
    owner: actionOwnerName,
    executer: () => {
      reset();
      return Promise.resolve();
    },
  }, actionDependencies);

  useConfigurableActionImplementation<object, IValidatable>(actionsOwnerId, Validate, {
    owner: actionOwnerName,
    executer: (_, actionContext) => {
      if (isDefined(actionContext.validate)) {
        return actionContext.validate();
      }
      return Promise.resolve();
    },
  }, actionDependencies);

  //#endregion

  const content = getStepDescritpion(showStepStatus, sequence, current);

  return { components, current, currentStep, visibleSteps, back, cancel, close, done, content, executeBooleanExpression, next, reset, setStep };
};
