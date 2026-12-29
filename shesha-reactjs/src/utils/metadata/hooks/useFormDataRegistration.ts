import { useCallback, useMemo } from "react";
import { DataTypes } from "@/interfaces";
import { FormFullName, useMetadataOrUndefined, useMetadataDispatcher } from "@/providers";
import { isEntityMetadata } from "@/interfaces/metadata";
import { useFormPersisterIfAvailable } from "@/providers/formPersisterProvider";
import { TypesImporter } from "../typesImporter";
import { MetadataBuilderAction } from "../metadataBuilder";
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';

export const useFormDataRegistration = (): MetadataBuilderAction => {
  const meta = useMetadataOrUndefined();
  const { formProps } = useFormPersisterIfAvailable() ?? {};
  const { getMetadata } = useMetadataDispatcher();

  const formMetadata = meta?.metadata;
  const formId = useMemo<FormFullName | undefined>(() => {
    return isDefined(formProps) && !isNullOrWhiteSpace(formProps.module) && !isNullOrWhiteSpace(formProps.name)
      ? { name: formProps.name, module: formProps.module }
      : undefined;
  }, [formProps]);

  const action = useCallback<MetadataBuilderAction>((metaBuilder, name = "data") => {
    if (isDefined(formId)) {
      // add form model definition
      metaBuilder.addCustom(name, "Form values", ({ typeDefinitionBuilder }) => {
        const baseTypeGetter = isDefined(formMetadata) && isEntityMetadata(formMetadata) && !isNullOrWhiteSpace(formMetadata.entityModule)
          ? getMetadata({ dataType: DataTypes.entityReference, modelType: { name: formMetadata.entityType, module: formMetadata.entityModule } })
            .then((meta) => {
              return isDefined(meta) && isEntityMetadata(meta) && !isNullOrWhiteSpace(meta.entityModule)
                ? typeDefinitionBuilder.getEntityType({ name: meta.entityType, module: meta.entityModule })
                : Promise.resolve(null);
            })
          : Promise.resolve(null);

        return baseTypeGetter.then((response) => {
          const commentBlock = `/**
  * Model of the ${formId.module}/${formId.name} form
  */`;
          const modelDefinition = isDefined(response) && !isNullOrWhiteSpace(response.filePath)
            ? `
  import { ${response.typeName} } from '${TypesImporter.cleanupFileNameForImport(response.filePath)}';
  import { IDelayedUpdateGroup } from '../../../apis/form.ts';
  
  ${commentBlock}
  export interface FormModel extends ${response.typeName} {
    [key: string]: any;
    addDelayedUpdate?: ((data: Values) => IDelayedUpdateGroup[]) | undefined;
  }`
            : `
  import { IDelayedUpdateGroup } from '../../../apis/form.ts';

  ${commentBlock}
  export interface FormModel {
    [key: string]: any;
    addDelayedUpdate?: ((data: Values) => IDelayedUpdateGroup[]) | undefined;
  }`;
          return typeDefinitionBuilder.makeFormType(formId, modelDefinition);
        });
      });
    };
  }, [formId, formMetadata, getMetadata]);

  return action;
};
