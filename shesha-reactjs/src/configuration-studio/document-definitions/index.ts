import { EntityDocumentDefinition } from './entity';
import { FormDocumentDefinition } from './form';
import { NotificationDocumentDefinition } from './notification';
import { NotificationChannelDocumentDefinition } from './notification-channel';
import { PermissionDocumentDefinition } from './permission-definition';
import { PermissionScopeParamDefinition } from './permission-scope-param';
import { ReferenceListDocumentDefinition } from './reference-list';
import { RoleDocumentDefinition } from './role';
import { RoleTypeDocumentDefinition } from './role-type';
import { SettingDocumentDefinition } from './setting';
import { HomeDocumentDefinition } from './special-home';
import { SettingsDocumentDefinition } from './special-settings';

export const SheshaDocumentDefinitions = [
  // special docs
  HomeDocumentDefinition,
  SettingsDocumentDefinition,

  // configuration items
  EntityDocumentDefinition,
  FormDocumentDefinition,
  NotificationDocumentDefinition,
  NotificationChannelDocumentDefinition,
  PermissionDocumentDefinition,
  ReferenceListDocumentDefinition,
  RoleDocumentDefinition,
  RoleTypeDocumentDefinition,
  SettingDocumentDefinition,
  PermissionScopeParamDefinition,
];
