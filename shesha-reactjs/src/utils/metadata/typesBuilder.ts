import { DataTypes, FormFullName } from "@/interfaces";
import {
  GenericTypeDeclaration,
  IArrayMetadata,
  IEntityMetadata,
  IHasEntityType,
  IMemberMetadata,
  IMethodMetadata,
  IObjectMetadata,
  IPropertyMetadata,
  ITypeDefinitionBuilder,
  ModelTypeIdentifier,
  NestedProperties,
  TypeAndLocation,
  TypeDefinition,
  TypeImport,
  hasTypeDefinition,
  isDataPropertyMetadata,
  isEntityMetadata,
  isIHasEntityType,
  isIHasItemsType,
  isPropertiesArray,
  isPropertiesLoader,
  isPublicIMemberMetadata,
} from "@/interfaces/metadata";
import camelcase from "camelcase";
import { isEmptyString, toCamelCase } from "../string";
import { StringBuilder } from "./stringBuilder";
import { TypesImporter } from "./typesImporter";
import { MetadataFetcher } from "./metadataBuilder";
import { CODE, entitiesCode } from "@/publicJsApis/apis";
import { Environment } from "@/publicJsApis/apis/metadataBuilder";
import { EOL } from "./models";
import { DataTypeInfo } from "@/providers/sheshaApplication/publicApi/entities/models";
import { isDefined, isNotNullOrWhiteSpace, isNullOrWhiteSpace } from "../nullables";

export interface BuildResult {
  content: string;
}
export interface BuildContext {
  requestedFiles: string[];
}

type OnUseComplexTypeHandler = (typeImport: TypeImport) => void;
export type BuildTypeContext = {
  environment?: Environment;
  onUseComplexType?: OnUseComplexTypeHandler;
};

type TypeBuildRequest = {
  typeAccessor: string;
  typesImporter: TypesImporter;
  metadata: IEntityMetadata;
  fileName: string;
};
type CommonTypeBuildRequest = TypeBuildRequest & {
  backEndTypeName: string | undefined;
};

type AsyncPropertyHandler = (property: IPropertyMetadata) => Promise<void>;
/**
 * Type definition builder
 */
export class TypesBuilder implements ITypeDefinitionBuilder {
  readonly isFileExists: (fileName: string) => boolean;

  readonly registerFile: (fileName: string, content: string) => void;

  readonly metadataFetcher: MetadataFetcher;

  readonly requestedEntities: Set<string> = new Set();

  constructor(metadataFetcher: MetadataFetcher, isFileExists: (fileName: string) => boolean, registerFile: (fileName: string, content: string) => void) {
    this.metadataFetcher = metadataFetcher;
    this.isFileExists = isFileExists;
    this.registerFile = registerFile;
  }

  #internalRegisterFile = (fileName: string, content: string): void => {
    // note: in some cases we have to double check existence of the file because it may be registered recursively
    if (!this.isFileExists(fileName))
      this.registerFile(fileName, content);
  };

  /**
   * Asynchronously iterates through the properties and handles each property using the provided property handler.
   *
   * @param {NestedProperties} properties - the properties to iterate through
   * @param {AsyncPropertyHandler} propertyHandler - the handler function for each property
   * @return {Promise<void>} a promise that resolves once all properties have been handled
   */
  async #iterateProperties(properties: NestedProperties, propertyHandler: AsyncPropertyHandler): Promise<void> {
    if (!properties)
      return;

    const loadedProperties = isPropertiesArray(properties)
      ? properties
      : isPropertiesLoader(properties)
        ? await properties()
        : [];

    const sortedProperties = [...loadedProperties].sort((a, b) => a.path.localeCompare(b.path));
    for (const prop of sortedProperties) {
      await propertyHandler(prop);
    }
  };

  getEntityTypeName = (entityType: string): string => {
    return camelcase(entityType, { pascalCase: true });
  };

  #getEntityFileName = (typeAccessor: string, moduleAccessor?: string): string => {
    const folder = moduleAccessor ?? "[no-module]";
    return `entities/${folder}/${typeAccessor}.ts`;
  };

  #appendCommentBlock = (sb: StringBuilder, lines: (string | null | undefined)[]): void => {
    const filteredLines = lines.filter((l) => Boolean(l));
    if (filteredLines.length > 0) {
      filteredLines.forEach((line, index) => {
        const prefix = index === 0 ? '/**' : ' *';
        const suffix = index === filteredLines.length - 1 ? ' */' : '';
        line = `${prefix} ${line}${suffix}`;
        sb.append(line);
      });
    }
  };

  makeFormType = (formId: FormFullName, content: string): TypeDefinition => {
    const formModelFileName = `forms/${formId.module}/${formId.name}/model.ts`;
    const definition: TypeDefinition = {
      typeName: 'FormModel',
      files: [{ content, fileName: formModelFileName }],
    };
    return definition;
  };

  makeFile = (fileName: string, content: string): void => {
    this.#internalRegisterFile(fileName, content);
  };

  makeEntitiesBaseTypes = (): void => {
    this.makeFile(CODE.ENTITY_BASE_TYPES_PATH, entitiesCode);
  };

  buildCommonTypeAsync = async (request: CommonTypeBuildRequest): Promise<string> => {
    const { typeAccessor, typesImporter, metadata, fileName, backEndTypeName } = request;
    const sb = new StringBuilder();

    typesImporter.import({ typeName: CODE.ENVIRONMENT_TYPE, filePath: CODE.ENTITY_BASE_TYPES_PATH });

    this.#appendCommentBlock(sb, [metadata.entityType, metadata.description]);
    sb.append(`export type ${typeAccessor}<Env extends ${CODE.ENVIRONMENT_TYPE} = ${CODE.ENVIRONMENT_TYPE}.None> = {`);
    sb.incIndent();
    await this.#iterateProperties(metadata.properties, async (prop) => {
      try {
        const propertyName = toCamelCase(prop.path);
        const dataType = await this.#getTypescriptType(prop, {
          onUseComplexType: (typeInfo) => {
            typesImporter.import({ typeName: typeInfo.typeName, filePath: typeInfo.filePath });
          },
        });

        if (dataType) {
          if (dataType.filePath !== fileName)
            typesImporter.import(dataType);

          const isEntity = isEntityMetadata(dataType.metadata);
          const typeName = isEntity
            ? `${dataType.typeName}<Env>`
            : dataType.typeName;

          this.#appendCommentBlock(sb, [prop.label, prop.description]);
          sb.append(`${propertyName}${prop.isNullable === true ? '?' : ''}: ${typeName}${prop.isNullable === true ? ' | undefined' : ''};`);
        }
      } catch (e) {
        // skip errors with logging to not break the build
        console.warn((e as Error).message);
      }
    });
    sb.decIndent();
    if (!isNullOrWhiteSpace(backEndTypeName)) {
      sb.append(`& (Env extends Environment.BackEnd ? ${backEndTypeName} : {});`);
    } else {
      sb.append("};");
    }
    return sb.build();
  };

  #makeAsync = (typeName: string, isAsync: boolean): string => {
    return isAsync
      ? `Promise<${typeName}>`
      : typeName;
  };

  #buildMethodReturnTypeAsync = async (method: IMethodMetadata, typesImporter: TypesImporter): Promise<string> => {
    const returnType = method.returnType
      ? await this.#getTypescriptType(method.returnType)
      : undefined;

    if (!isNullOrWhiteSpace(returnType?.filePath))
      typesImporter.import(returnType);

    const typeName = returnType?.typeName ?? 'void';
    return this.#makeAsync(typeName, method.isAsync);
  };

  #buildMethodArgumentsAsync = (method: IMethodMetadata, _typesImporter: TypesImporter): Promise<string> => {
    // TODO: implement arguments support
    const result = method.arguments && method.arguments.length > 0
      ? 'args: any'
      : '';
    return Promise.resolve(result);
  };

  buildBackEndTypeAsync = async (request: TypeBuildRequest): Promise<string | undefined> => {
    const { typeAccessor, metadata, typesImporter } = request;

    // TODO: implement arguments support
    // const supportedMethods = (metadata.methods ?? []).filter(m => !m.arguments || m.arguments.length === 0);
    const supportedMethods = metadata.methods ?? [];
    if (supportedMethods.length === 0)
      return undefined;

    const sb = new StringBuilder();
    sb.append(`export type ${typeAccessor} = {`);
    sb.incIndent();
    for (const method of supportedMethods) {
      const methodName = toCamelCase(method.name);

      const returnType = await this.#buildMethodReturnTypeAsync(method, typesImporter);
      const methodArgs = await this.#buildMethodArgumentsAsync(method, typesImporter);

      sb.append(`${methodName}: (${methodArgs}) => ${returnType};`);
    }
    sb.decIndent();
    sb.append("};");
    return sb.build();
  };

  #getEnvironmentSpecificEntityTypeDeclaration = (typeName: string, environment: Environment | undefined): GenericTypeDeclaration | undefined => {
    const envName = environment === Environment.BackEnd
      ? CODE.ENVIRONMENT_BACK_END
      : environment === Environment.FrontEnd
        ? CODE.ENVIRONMENT_FRONT_END
        : undefined;
    return isNullOrWhiteSpace(envName)
      ? undefined
      : {
        typeDeclaration: `${typeName}<${envName}>`,
        dependencies: [{ typeName: CODE.ENVIRONMENT_TYPE, filePath: CODE.ENTITY_BASE_TYPES_PATH }],
      };
  };

  getEntityType = async (typeId: ModelTypeIdentifier, context?: BuildTypeContext): Promise<TypeAndLocation | undefined> => {
    const entityMetadata = await this.metadataFetcher(typeId);
    if (!entityMetadata || !isEntityMetadata(entityMetadata))
      throw new Error(`Specified type is not an entity: '${typeId.module}:${typeId.name}'`);

    const { typeAccessor, moduleAccessor } = entityMetadata;
    if (isNullOrWhiteSpace(moduleAccessor) || isNullOrWhiteSpace(typeAccessor))
      return undefined;

    const fileName = this.#getEntityFileName(typeAccessor, moduleAccessor);
    const typeName = typeAccessor;
    const fullName = `${moduleAccessor}/${typeAccessor}`;

    if (this.requestedEntities.has(fullName))
      return { typeName: typeAccessor, filePath: fileName, metadata: entityMetadata };
    this.requestedEntities.add(fullName);

    if (this.isFileExists(fileName))
      return { typeName: typeAccessor, filePath: fileName, metadata: entityMetadata };

    // import base interfaces
    this.makeEntitiesBaseTypes();

    const typesImporter = new TypesImporter();

    const buildRequest: TypeBuildRequest = {
      typesImporter,
      typeAccessor,
      metadata: entityMetadata,
      fileName: fileName,
    };
    const backEndType = `${typeAccessor}Backend`;
    const backEndCode = await this.buildBackEndTypeAsync({ ...buildRequest, typeAccessor: backEndType });
    const commonTypeCode = await this.buildCommonTypeAsync({
      ...buildRequest,
      backEndTypeName: !isNullOrWhiteSpace(backEndCode) ? backEndType : undefined,
    });

    const importSection = typesImporter.generateImports();

    const content = [importSection, backEndCode, commonTypeCode].filter(isNotNullOrWhiteSpace).join(EOL);

    this.makeFile(fileName, content);

    const envSpecificDeclaration = this.#getEnvironmentSpecificEntityTypeDeclaration(typeAccessor, context?.environment);
    return {
      typeName: typeName,
      filePath: fileName,
      metadata: entityMetadata,
      ...envSpecificDeclaration,
    };
  };

  #getTypeIdentifier = (property: DataTypeInfo): ModelTypeIdentifier | undefined => {
    const { dataFormat } = property;
    // TODO: merge entityType and dataFormat
    const entityType = isIHasEntityType(property) ? property.entityType : dataFormat;

    if (isNullOrWhiteSpace(entityType))
      return undefined;

    if (isIHasEntityType(property) && entityType && !isNullOrWhiteSpace(property.entityModule)) {
      return {
        name: entityType,
        module: property.entityModule,
      };
    } else
      return undefined;
  };

  buildArrayType = async (property: IArrayMetadata, context?: BuildTypeContext): Promise<TypeAndLocation> => {
    return await this.#getArrayType(property, context);
  };

  #getArrayType = async (property: DataTypeInfo, context?: BuildTypeContext): Promise<TypeAndLocation> => {
    switch (property.dataFormat) {
      case DataTypes.entityReference: {
        if (isIHasEntityType(property) && !isNullOrWhiteSpace(property.entityType) && !isNullOrWhiteSpace(property.entityModule)) {
          const itemTypeFixed: IPropertyMetadata & IHasEntityType = {
            path: 'item',
            dataType: DataTypes.entityReference,
            entityType: property.entityType,
            entityModule: property.entityModule,
          };
          const itemType = await this.#getTypescriptType(itemTypeFixed);

          if (!isNullOrWhiteSpace(itemType?.typeName)) {
            if (!isNullOrWhiteSpace(itemType.filePath) && context?.onUseComplexType)
              context.onUseComplexType({ typeName: itemType.typeName, filePath: itemType.filePath });
            return { typeName: `${itemType.typeName}[]` };
          } else {
            console.warn(`Failed to build type ${property.entityModule}${property.entityType}`, property);
          }
        }
        break;
      }
      case DataTypes.referenceListItem: {
        return { typeName: `number[]` };
      }
    }

    if (isIHasItemsType(property)) {
      const path = "name" in property.itemsType && typeof property.itemsType['name'] === 'string'
        ? property.itemsType['name']
        : "path" in property.itemsType && typeof property.itemsType['path'] === 'string'
          ? property.itemsType["path"]
          : "";
      const itemTypeFixed: IMemberMetadata = { ...property.itemsType, path };
      const itemType = await this.#getTypescriptType(itemTypeFixed);

      if (itemType) {
        if (!isNullOrWhiteSpace(itemType.filePath) && context?.onUseComplexType)
          context.onUseComplexType({ typeName: itemType.typeName, filePath: itemType.filePath });
        return { typeName: `${itemType.typeName}[]` };
      }
    }

    return { typeName: "any[]" };
  };

  #getEntityPropertyType = async (property: DataTypeInfo, context?: BuildTypeContext): Promise<TypeAndLocation | undefined> => {
    const typeId = this.#getTypeIdentifier(property);
    return typeId
      ? await this.getEntityType(typeId, context)
      : undefined;
  };

  #generateFileName = (keyType: string): string => {
    return `apis/${camelcase(keyType)}.ts`;
  };

  #getObjectType = async (propertyName: string, properties: NestedProperties): Promise<TypeAndLocation> => {
    if (!properties || properties.length === 0) {
      return { typeName: "{ [key: string]: any }" };
    }
    const typeName = camelcase(propertyName, { pascalCase: true });
    const fileName = this.#generateFileName(typeName);

    const typesImporter = new TypesImporter();

    if (!this.isFileExists(fileName)) {
      const sb = new StringBuilder();
      sb.append(`export interface ${typeName} {`);
      sb.incIndent();
      await this.#iterateProperties(properties, async (prop) => {
        const dataType = await this.#getTypescriptType(prop);
        if (dataType) {
          typesImporter.import(dataType);
          if (!isNullOrWhiteSpace(prop.label) || !isNullOrWhiteSpace(prop.description)) {
            this.#appendCommentBlock(sb, [prop.label, prop.description]);
          }
          sb.append(`${prop.path}${prop.isNullable === true ? '?' : ''}: ${dataType.typeName}${prop.isNullable === true ? ' | undefined' : ''};`);
        }
      });
      sb.decIndent();
      sb.append("}");
      const exportSection = sb.build();

      const importSection = typesImporter.generateImports();
      const content = importSection
        ? `${importSection}${EOL}${exportSection}`
        : exportSection;

      this.makeFile(fileName, content);
    }

    return { typeName, filePath: fileName };
  };

  #getTypescriptType = async (property: DataTypeInfo, context?: BuildTypeContext): Promise<TypeAndLocation | undefined> => {
    if (hasTypeDefinition(property)) {
      const definition = await property.typeDefinitionLoader({ typeDefinitionBuilder: this });

      if (!isDefined(definition))
        return { typeName: 'unknown' };

      definition.files.forEach((file) => {
        this.makeFile(file.fileName, file.content);
      });
      const fileName = definition.files.length > 0 && isDefined(definition.files[0])
        ? definition.files[0].fileName
        : undefined;

      return { typeName: definition.typeName, filePath: fileName };
    }

    switch (property.dataType) {
      case DataTypes.boolean:
        return { typeName: 'boolean' };
      case DataTypes.number:
      case DataTypes.referenceListItem:
        return { typeName: 'number' };
      case DataTypes.string:
      case DataTypes.guid:
        return { typeName: 'string' };
      case DataTypes.date:
        return { typeName: 'Date' };
      case DataTypes.dateTime:
        return { typeName: 'Date' };
      case DataTypes.any:
        return { typeName: 'any' };
      case DataTypes.entityReference:
        return await this.#getEntityPropertyType(property, context);
      case DataTypes.object:
        return isPublicIMemberMetadata(property) && isDataPropertyMetadata(property) && isDefined(property.properties)
          ? await this.#getObjectType(property.path, property.properties)
          : { typeName: 'Record<string, unknown>' };
      case DataTypes.array:
        return await this.#getArrayType(property, context);
      default:
        return undefined;
    }
  };

  #getDataTypeDeclaration = (dataType: TypeAndLocation, isNullable: boolean): string => {
    const type = !isNullOrWhiteSpace(dataType.typeDeclaration) ? dataType.typeDeclaration : dataType.typeName;

    return isNullable
      ? `${type} | null`
      : type;
  };

  /**
   * Build type definition for specified list of properties
   */
  async buildConstants(properties: NestedProperties, context?: BuildTypeContext): Promise<BuildResult> {
    const typesImporter = new TypesImporter();
    const sb = new StringBuilder();

    await this.#iterateProperties(properties, async (prop) => {
      const dataType = await this.#getTypescriptType(prop, context);
      if (dataType) {
        typesImporter.import(dataType);

        this.#appendCommentBlock(sb, [prop.label, prop.description]);

        typesImporter.importAll(dataType.dependencies);
        const typeDefinition = this.#getDataTypeDeclaration(dataType, prop.isNullable ?? false);

        sb.append(`export const ${prop.path}: ${typeDefinition};`);
      }
    });

    const exportSection = sb.build();

    const importSection = typesImporter.generateImports();

    const result: BuildResult = {
      content: importSection && !isEmptyString(importSection)
        ? `${importSection}${EOL}${exportSection}`
        : exportSection,
    };
    return result;
  }

  getBaseType = async (metadata: IObjectMetadata): Promise<TypeAndLocation | undefined> => {
    const { typeDefinitionLoader } = metadata;
    if (!typeDefinitionLoader)
      return undefined;

    const definition = await typeDefinitionLoader({ typeDefinitionBuilder: this });

    if (!isDefined(definition))
      return { typeName: 'unknown' };

    definition.files.forEach((file) => {
      this.makeFile(file.fileName, file.content);
    });

    const fileName = definition.files.length > 0 && isDefined(definition.files[0])
      ? definition.files[0].fileName
      : undefined;

    return { typeName: definition.typeName, filePath: fileName };
  };

  async buildType(metadata: IObjectMetadata): Promise<BuildResult> {
    const { name: typeName, properties } = metadata;

    const typesImporter = new TypesImporter();

    const baseTypeDef = await this.getBaseType(metadata);
    const extendsClause = !isNullOrWhiteSpace(baseTypeDef?.typeName)
      ? `extends ${baseTypeDef.typeName} `
      : "";
    if (baseTypeDef)
      typesImporter.import(baseTypeDef);

    const sb = new StringBuilder();
    sb.append(`export interface ${typeName} ${extendsClause}{`);
    sb.incIndent();
    await this.#iterateProperties(properties, async (prop) => {
      const dataType = await this.#getTypescriptType(prop);
      if (dataType) {
        typesImporter.import(dataType);
        this.#appendCommentBlock(sb, [prop.label, prop.description]);
        sb.append(`${prop.path}${prop.isNullable === true ? '?' : ''}: ${dataType.typeName}${prop.isNullable === true ? ' | undefined' : ''};`);
      }
    });
    sb.decIndent();
    sb.append("}");
    const exportSection = sb.build();

    const importSection = typesImporter.generateImports();
    const content = importSection
      ? `${importSection}${EOL}${exportSection}`
      : exportSection;

    const result: BuildResult = {
      content,
    };
    return result;
  }
}
