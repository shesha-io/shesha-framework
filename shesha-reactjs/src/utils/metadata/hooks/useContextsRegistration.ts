import { isPropertiesArray } from "@/interfaces/metadata";
import { IObjectMetadataBuilder } from "../metadataBuilder";
import { isDefined, isNotEmpty } from '@/utils/nullables';
import { IDataContextDescriptor } from "@/providers/dataContextManager/models";

export const getContextWithProperties = (builder: IObjectMetadataBuilder, context: IDataContextDescriptor): void => {
  const meta = context.metadata;
  if (isDefined(meta) && (isNotEmpty(meta.properties?.length) || isNotEmpty(meta.methods?.length) || isDefined(meta.typeDefinitionLoader))) {
    builder.addObject(context.name, context.description, (builder) => {
      if (isDefined(meta.typeDefinitionLoader))
        builder.setTypeDefinition(meta.typeDefinitionLoader);
      if (isPropertiesArray(meta.properties))
        builder.setProperties(meta.properties);
      if (isDefined(meta.methods) && Array.isArray(meta.methods))
        builder.setMethods(meta.methods);
      return builder;
    });
  } else {
    builder.addObject(context.name, context.description, (builder) => {
      builder.addAny('[key: string]', 'fields');
    });
  }
};
