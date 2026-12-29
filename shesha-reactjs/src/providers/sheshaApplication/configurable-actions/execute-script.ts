import { FormMarkupFactory, IActionDescriptor, IActionExecutionContext } from '@/interfaces/configurableAction';
import { nanoid } from '@/utils/uuid';
import { useConfigurableActionImplementation } from '@/providers/configurableActionsDispatcher';
import { SheshaActionOwners } from '../../configurableActionsDispatcher/models';
import { executeScript } from '../../form/utils';

import { isDefined } from '@/utils/nullables';

export interface IExecuteScriptArguments {
  expression: string;
  executer?: (context: IActionExecutionContext) => Promise<unknown>;
}

const executeScriptArgumentsForm: FormMarkupFactory = ({ availableConstants, fbf }) => {
  return fbf()
    .addSettingsInput({
      id: nanoid(),
      inputType: 'codeEditor',
      propertyName: 'expression',
      label: 'Expression',
      mode: 'dialog',
      wrapInTemplate: true,
      templateSettings: {
        functionName: "executeScriptAsync",
        useAsyncDeclaration: true,
      },
      availableConstants: availableConstants,
    })
    .toJson();
};

export const ExecuteScript: IActionDescriptor<IExecuteScriptArguments> = {
  name: 'Execute Script',
  sortOrder: 1,
  hasArguments: true,
  argumentsFormMarkup: (formArgs) => executeScriptArgumentsForm(formArgs),
};

export const useExecuteScriptAction = (): void => {
  useConfigurableActionImplementation<IExecuteScriptArguments>(
    SheshaActionOwners.Common,
    ExecuteScript,
    {
      isPermanent: true,
      owner: 'Common',
      executer: ({ expression, executer }, context) => {
        if (isDefined(executer)) {
          return executer(context);
        } else {
          if (!expression)
            return Promise.reject('Expected expression to be defined but it was found to be empty.');

          return executeScript(expression, context);
        }
      },
    },
    [],
  );
};
