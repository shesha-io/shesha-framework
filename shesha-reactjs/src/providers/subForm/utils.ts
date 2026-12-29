import { asPropertiesArray, IModelMetadata, isEntityReferencePropertyMetadata } from '@/interfaces/metadata';
import { IEntityTypeIdentifier } from '@/providers/sheshaApplication/publicApi/entities/models';
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';

/** Entity type of the entity reference property the sub-form is bound to, if the metadata has it */
export const getEntityTypeFromMetadata = (propertyName: string, metadata: IModelMetadata): IEntityTypeIdentifier | undefined => {
  const properties = asPropertiesArray(metadata.properties, []);
  const property = properties.find((p) => p.path.toLowerCase() === propertyName.toLowerCase());
  return isDefined(property) && isEntityReferencePropertyMetadata(property) && !isNullOrWhiteSpace(property.entityType)
    ? { name: property.entityType, module: property.entityModule ?? null }
    : undefined;
};
