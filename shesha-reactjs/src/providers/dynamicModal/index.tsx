import { App } from 'antd';
import { FC, PropsWithChildren, useCallback, useContext, useMemo, useReducer } from 'react';
import { useConfigurableActionDispatcherProxy, useConfigurableActionImplementation } from '@/providers/configurableActionsDispatcher';
import { IActionExecutionContext } from '@/interfaces/configurableAction';
import { SheshaActionOwners } from '../configurableActionsDispatcher/models';
import { EvaluationContext, executeScript, isValidFormIdentifier, recursiveEvaluator } from '../form/utils';
import { createModalAction, openAction, removeAllModalsAction, removeModalAction } from './actions';
import {
  IShowConfirmationArguments,
} from './configurable-actions/show-confirmation-arguments';
import { ICloseModalActionArguments, IShowModalActionArguments } from './configurable-actions/dialog-arguments';
import {
  DYNAMIC_MODAL_CONTEXT_INITIAL_STATE,
  DynamicModalActionsContext,
  DynamicModalInstanceContext,
  DynamicModalStateContext,
  IDynamicModalActionsContext,
  IDynamicModalStateContext,
} from './contexts';
import { ICommonModalProps, IModalInstance, IModalProps } from './models';
import { reducer } from './reducer';
import { nanoid } from '@/utils/uuid';
import { DynamicModalRenderer } from './renderer';
import { throwError } from '@/utils/errors';
import { getLatestInstance } from './utils';
import { createModalApi, IModalApi, createFallbackModalApi } from './modalApi';
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';
import { CloseDialog } from './configurable-actions/close-dialog';
import { ShowDialog } from './configurable-actions/show-dialog';
import { ShowConfirmationDialog } from './configurable-actions/show-confirmation-dialog';

type IDynamicModalActionExecutionContext = IActionExecutionContext & {
  configurableActionsDispatcherProxy?: FC<PropsWithChildren>;
};


const DynamicModalProvider: FC<PropsWithChildren> = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, {
    ...DYNAMIC_MODAL_CONTEXT_INITIAL_STATE,
  });
  const actionDependencies = [state];
  const { modal } = App.useApp();

  // ShowConfirmationDialog
  useConfigurableActionImplementation<IShowConfirmationArguments>(
    SheshaActionOwners.Common,
    ShowConfirmationDialog,
    {
      owner: 'Common',
      executer: (actionArgs, _context) => {
        return new Promise((resolve, reject) => {
          modal.confirm({
            title: actionArgs.title,
            content: actionArgs.content,
            okText: actionArgs.okText ?? 'Yes',
            cancelText: actionArgs.cancelText ?? 'No',
            okButtonProps: {
              type: 'primary',
              danger: true,
            },
            onCancel: () => {
              reject();
            },
            onOk: () => {
              resolve(true);
            },
          });
        });
      },
    },
    actionDependencies,
  );

  const removeModal = useCallback((id: string): void => {
    dispatch(removeModalAction(id));
  }, []);

  const closeModal = useCallback((id: string): void => {
    const instance = state.instances[id];
    if (!isDefined(instance)) {
      console.warn(`Modal with id ${id} not found`);
      return;
    }

    removeModal(instance.id);

    const { props, onClose } = instance;
    if (isDefined(props.onCancel)) props.onCancel();
    else
      if (isDefined(onClose)) onClose(false);
  }, [removeModal, state.instances]);

  const removeAllModals = useCallback((): void => {
    // Settle any pending Show Dialog promises by invoking each instance's onClose(false)
    // before clearing state, so awaiting callers reject instead of hanging forever.
    Object.values(state.instances).forEach((instance) => {
      try {
        instance.onClose?.(false);
      } catch (err) {
        console.error('Failed to settle modal onClose during removeAllModals', err);
      }
    });
    dispatch(removeAllModalsAction());
  }, [state]);

  const createModal = useCallback(<TValue extends object = object>(modalProps: ICommonModalProps<TValue>): void => {
    dispatch(createModalAction({ modalProps: { ...modalProps, width: modalProps.width ?? '60%' } as ICommonModalProps }));
  }, []);

  useConfigurableActionImplementation<IShowModalActionArguments, IDynamicModalActionExecutionContext, unknown>(
    SheshaActionOwners.Common,
    ShowDialog,
    {
      owner: 'Common',
      executer: (actionArgs, context) => {
        const modalId = nanoid();

        const { formMode, formId, ...restArguments } = actionArgs;
        if (!isValidFormIdentifier(formId))
          throw new Error("Form Id is required");

        const argumentsExpression = actionArgs.formArguments?.trim();
        const argumentsPromise = !isNullOrWhiteSpace(argumentsExpression)
          ? executeScript<object>(argumentsExpression, context)
          : Promise.resolve(undefined);

        return argumentsPromise.then((dialogArguments) => {
          const parentFormValues = context.data ?? {};

          const { modalWidth, customWidth, widthUnits, showCloseIcon = true } = actionArgs;

          return new Promise((resolve, reject) => {
            const modalProps: IModalProps = {
              ...restArguments,
              formId: formId,
              mode: formMode === "edit" ? "edit" : "readonly",
              id: modalId,
              title: actionArgs.modalTitle,
              showCloseIcon: showCloseIcon,
              width: modalWidth === 'custom' && isDefined(customWidth) ? `${customWidth}${widthUnits}` : modalWidth,
              formArguments: dialogArguments,
              parentFormValues: parentFormValues,
              isVisible: true,
              onCancel: () => {
                reject("Cancelled");
              },
              onSubmitted: (values) => {
                removeModal(modalId);
                resolve(values); // TODO: return result e.g. we may need to handle created entity id and navigate to edit/details page
              },
              onClose: (positive = false, result) => {
                if (positive)
                  resolve(result);
                else
                  reject(result);
              },
              wrapper: context.configurableActionsDispatcherProxy,
            };

            createModal({ ...modalProps });
          });
        });
      },
      evaluateArguments: (argumentsConfiguration, evaluationData) => {
        const evaluationContext: EvaluationContext = {
          contextData: evaluationData,
          path: '',
          evaluationFilter: (context, _data) => context.path !== 'buttons',
        };
        return recursiveEvaluator(argumentsConfiguration, evaluationContext);
      },
      useDynamicContextHook: () => {
        const configurableActionsDispatcherProxy = useConfigurableActionDispatcherProxy();
        return { configurableActionsDispatcherProxy };
      },
    },
    actionDependencies,
  );

  //#region Close the latest Dialog
  useConfigurableActionImplementation<ICloseModalActionArguments>(SheshaActionOwners.Common,
    CloseDialog,
    {
      owner: 'Common',
      executer: (actionArgs) => {
        return new Promise((resolve, reject) => {
          const latestInstance = getLatestInstance(state.instances, (inst) => inst.isVisible);

          if (isDefined(latestInstance)) {
            removeModal(latestInstance.id);
            latestInstance.onClose?.(actionArgs.showDialogResult === 'true');
            resolve({});
          } else {
            reject('There is no open dialog to close');
          }
        });
      },
    },
    actionDependencies,
  );
  //#endregion

  const open = useCallback(<TValue extends object = object>(modalProps: ICommonModalProps<TValue>): void => {
    dispatch(openAction(modalProps as ICommonModalProps));
  }, []);

  const modalExists = useCallback((id: string): boolean => {
    return isDefined(state.instances[id]);
  }, [state]);

  const actions = useMemo<IDynamicModalActionsContext>(() => {
    return { open, createModal, closeModal, removeModal, removeAllModals, modalExists };
  }, [open, createModal, closeModal, removeModal, removeAllModals, modalExists]);

  return (
    <DynamicModalStateContext.Provider value={state}>
      <DynamicModalActionsContext.Provider value={actions}>
        <DynamicModalRenderer id="root">
          {children}
        </DynamicModalRenderer>
      </DynamicModalActionsContext.Provider>
    </DynamicModalStateContext.Provider>
  );
};

const useDynamicModalState = (): IDynamicModalStateContext => useContext(DynamicModalStateContext) ?? throwError("useDynamicModalState must be used within a DynamicModalProvider");

function useDynamicModalStateOrUndefined(): IDynamicModalStateContext | undefined {
  return useContext(DynamicModalStateContext);
}

const useDynamicModalActions = (): IDynamicModalActionsContext => useContext(DynamicModalActionsContext) ?? throwError("useDynamicModalActions must be used within a DynamicModalProvider");

function useDynamicModalActionsOrUndefined(): IDynamicModalActionsContext | undefined {
  return useContext(DynamicModalActionsContext);
}

const useDynamicModals = (): IDynamicModalStateContext & IDynamicModalActionsContext => {
  return { ...useDynamicModalState(), ...useDynamicModalActions() };
};

function useDynamicModalsOrUndefined(): (IDynamicModalStateContext & IDynamicModalActionsContext) | undefined {
  const state = useDynamicModalStateOrUndefined();
  const actions = useDynamicModalActionsOrUndefined();

  if (!isDefined(state) || !isDefined(actions)) return undefined;

  return { ...state, ...actions };
}

interface SimpleModal {
  open: () => void;
  close: () => void;
}

const useModal = <Values extends object = object>(modalProps: IModalProps<Values> | undefined): SimpleModal => {
  const context = useDynamicModals();

  const instance = useMemo<SimpleModal>(() => ({
    open: () => {
      if (!isDefined(modalProps))
        throw new Error('Modal props are not defined');

      if (!context.modalExists(modalProps.id))
        context.createModal({ ...modalProps, isVisible: true });
    },
    close: () => {
      if (!isDefined(modalProps))
        throw new Error('Modal props are not defined');

      context.removeModal(modalProps.id);
    },
  }), [modalProps, context]);

  return instance;
};

const useClosestModal = (): IModalInstance | undefined => useContext(DynamicModalInstanceContext);

/**
 * Hook to get the modal API for use in scripts and code
 * @returns Modal API instance with methods to show dialogs, forms, and confirmations
 * @example
 * const modalApi = useModalApi();
 *
 * // Show a form in a modal
 * const result = await modalApi.showForm({
 *   formId: { name: 'my-form', module: 'app' },
 *   title: 'Edit Record'
 * });
 *
 * // Show a confirmation
 * const confirmed = await modalApi.confirm({
 *   title: 'Delete',
 *   content: 'Are you sure?'
 * });
 */
function useModalApi(): IModalApi {
  const { createModal, removeModal } = useDynamicModals();
  const { modal: antModalApi } = App.useApp();

  // Memoize the modal API to prevent unnecessary re-creations
  const modalApi = useMemo(
    () => createModalApi(createModal, removeModal, antModalApi),
    [createModal, removeModal, antModalApi],
  );

  return modalApi;
}

/**
 * Hook to get the modal API with fallback if provider is not available
 * Use this in contexts where DynamicModalProvider may not be available
 * @returns Modal API instance with full functionality when provider is available,
 * or a fallback API with limited functionality (only static methods like confirm, warning, etc.) when provider is not available.
 * Note: This hook always returns an IModalApi object, never undefined.
 */
function useModalApiWithFallback(): IModalApi {
  const modals = useDynamicModalsOrUndefined();
  const { modal: antModalApi } = App.useApp();

  // Memoize the modal API to prevent unnecessary re-creations
  const modalApi = useMemo(() => {
    if (!isDefined(modals)) {
      // Return fallback API with only static methods when provider is not available
      return createFallbackModalApi(antModalApi);
    }

    return createModalApi(modals.createModal, modals.removeModal, antModalApi);
  }, [modals, antModalApi]);

  return modalApi;
}

export {
  DynamicModalProvider,
  useClosestModal,
  useDynamicModals,
  useDynamicModalsOrUndefined,
  useModal,
  useModalApi,
  useModalApiWithFallback,
};
export type { IModalApi };
