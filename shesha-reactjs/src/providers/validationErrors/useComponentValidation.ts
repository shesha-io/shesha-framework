import { DependencyList, useEffect, useMemo } from 'react';
import { IModelValidation } from '@/utils/errors';
import { useValidationErrorsActionsOrDefault } from './index';
import { isDefined } from '@/utils/nullables';

/**
 * Hook for components to register validation errors with the parent FormComponent
 *
 * This hook automatically registers and unregisters validation errors when the component
 * mounts/unmounts or when validation results change.
 *
 * The component identity (id, name, type) is automatically obtained from the nearest
 * FormComponentValidationProvider, so you don't need to pass these values.
 *
 * @param validationFn - Function that returns validation result or undefined if no errors
 * @param deps - Dependencies array for the validation function
 *
 * @example
 * ```tsx
 * const MyComponent = () => {
 *   const store = useDataTableStoreOrUndefined();
 *
 *   useComponentValidation(
 *     () => {
 *       if (!store) {
 *         return {
 *           hasErrors: true,
 *           validationType: 'error',
 *           errors: [{
 *             propertyName: 'Missing Required Parent Component',
 *             error: 'CONFIGURATION ERROR: Component MUST be placed inside a Data Context.',
 *           }],
 *         };
 *       }
 *       return undefined;
 *     },
 *     [store]
 *   );
 *
 *   // Component will automatically show validation error in FormComponent
 *   return <div>My Component Content</div>;
 * };
 * ```
 */
export const useComponentValidation = (
  validationFn: () => IModelValidation | undefined,
  deps: DependencyList,
): IModelValidation | undefined => {
  // Get the validation actions from the provider
  const { registerValidation, unregisterValidation } = useValidationErrorsActionsOrDefault();

  const validationResult = useMemo((): IModelValidation | undefined => {
    const partialResult = validationFn();

    if (!isDefined(partialResult) || !partialResult.hasErrors) {
      return undefined;
    }

    return {
      ...partialResult,
      hasErrors: true,
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps,react-hooks/use-memo
  }, deps);

  useEffect(() => {
    // Register validation errors using the actions from the provider
    if (isDefined(validationResult)) {
      registerValidation(validationResult);
    } else {
      // Clear errors if validation passes
      unregisterValidation();
    }

    // Cleanup on unmount
    return () => {
      unregisterValidation();
    };
  }, [validationResult, registerValidation, unregisterValidation]);

  return validationResult;
};
