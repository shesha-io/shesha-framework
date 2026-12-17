import { DocumentDefinition, ITEM_TYPES } from "@/configuration-studio/models";

import { getGenericDefinition } from "../configurable-editor/genericDefinition";
import { CsRoleTypeIcon } from "@/icons/configurationStudioIcons";

export const RoleTypeDocumentDefinition: DocumentDefinition = getGenericDefinition(ITEM_TYPES.ROLE_TYPE, {
  icon: <CsRoleTypeIcon />,
  formId: { module: 'Shesha', name: 'cs-role-type-editor' },
});
