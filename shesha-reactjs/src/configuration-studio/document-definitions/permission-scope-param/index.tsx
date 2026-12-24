import { DocumentDefinition, ITEM_TYPES } from "@/configuration-studio/models";

import { getGenericDefinition } from "../configurable-editor/genericDefinition";
import { CsPermissionScopeParameterIcon } from "@/icons/configurationStudioIcons";

export const PermissionScopeParamDefinition: DocumentDefinition = getGenericDefinition(ITEM_TYPES.PERMISSION_SCOPE_PARAM, {
  icon: <CsPermissionScopeParameterIcon />,
  formId: { module: 'Shesha', name: 'cs-permission-scope-parameter-editor' },
});
