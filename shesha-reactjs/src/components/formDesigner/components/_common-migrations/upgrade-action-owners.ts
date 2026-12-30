import { IConfigurableActionConfiguration } from '@/interfaces/configurableAction';
import { SettingsMigrationContext } from '@/interfaces';
import { isDefined } from '@/utils/nullables';

const actionOwnerTypes = ['datatableContext', 'dataContext', 'subForm', 'list', 'wizard'];
const getActionOwner = (value: string, context: SettingsMigrationContext): string => {
  if (!value)
    return value;

  // convert standard actions
  if (value === 'Common')
    return 'shesha.common';
  if (value === 'Configuration Framework')
    return 'shesha.configurationFramework';
  if (value === 'Form')
    return 'shesha.form';

  const { allComponents } = context.flatStructure;
  for (const id in allComponents) {
    if (allComponents.hasOwnProperty(id)) {
      const component = allComponents[id];
      if (isDefined(component)) {
        const uniqueStateId = "uniqueStateId" in component ? component.uniqueStateId : undefined;
        if (uniqueStateId === value && "type" in component) {
          if (actionOwnerTypes.includes(component.type)) {
            return component.id;
          }
        }
      }
    }
  }

  return value;
};

export const upgradeActionConfig = (config: IConfigurableActionConfiguration | undefined, context: SettingsMigrationContext): IConfigurableActionConfiguration | undefined => {
  if (!isDefined(config))
    return config;

  const newOwner = getActionOwner(config.actionOwner, context);

  return {
    ...config,
    actionOwner: newOwner,
    onFail: upgradeActionConfig(config.onFail, context),
    onSuccess: upgradeActionConfig(config.onSuccess, context),
  };
};
