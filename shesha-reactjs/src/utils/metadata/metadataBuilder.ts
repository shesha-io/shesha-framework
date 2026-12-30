import { DataTypes, IReferenceListIdentifier } from "@/interfaces";
import { IEntityProperty, IFunctionProperty, IMethodMetadata, IModelMetadata, IObjectMetadata, IObjectProperty, IPropertyMetadata, ModelTypeIdentifier, PropertiesLoader, TypeDefinition, TypeDefinitionLoader, isEntityMetadata } from "@/interfaces/metadata";
import {
  Environment, PropertiesBuilder, StandardConstantInclusionArgs,
  IMetadataBuilder as IPublicMetadataBuilder,
  IObjectMetadataBuilder as IPublicObjectMetadataBuilder,
} from "@/publicJsApis/apis/metadataBuilder";
import { registerMetadataBuilderAction } from "./standardProperties";


import { IMemberType, IMetadata } from '@/publicJsApis/apis/metadata';
import { metadataSourceCode } from '@/publicJsApis/apis';
import { IEntityTypeIdentifier } from "@/providers/sheshaApplication/publicApi/entities/models";
import { getEntityTypeIdentifier } from "@/providers/metadataDispatcher/entities/utils";
import { isDefined } from "../nullables";


export interface IObjectMetadataBuilder extends IPublicObjectMetadataBuilder {
  // internal methods
  addCustom(path: string, label: string, typeDefinitionLoader: TypeDefinitionLoader, isNullable?: boolean): this;
  addFunction(path: string, label: string): this;
  addRefList(path: string, refListId: IReferenceListIdentifier, label: string): this;
  setPropertiesLoader(loader: PropertiesLoader): this;
  setProperties(properties: IPropertyMetadata[]): this;
  setMethods(methods: IMethodMetadata[]): this;
  setTypeDefinition(typeDefinitionLoader: TypeDefinitionLoader): this;
}

export type IMetadataBuilder = IPublicMetadataBuilder<IObjectMetadataBuilder>;

export type MetadataFetcher = (typeId: ModelTypeIdentifier) => Promise<IModelMetadata | null>;
export type MetadataBuilderAction = (builder: IObjectMetadataBuilder, name: string | undefined) => void;

export type WellKnownConstantDescriptor = {
  includeByDefault: boolean;
  buildAction: MetadataBuilderAction;
};

interface IMetadataBuilderInternal extends IMetadataBuilder {
  readonly environment: Environment;
  readonly metadataFetcher: MetadataFetcher;
  readonly standardProperties: Map<string, WellKnownConstantDescriptor>;
}

class ObjectMetadataBuilder implements IObjectMetadataBuilder {
  #metadataBuilder: IMetadataBuilderInternal;

  private metadata: IObjectMetadata = {
    dataType: DataTypes.object,
    properties: null,
  };

  constructor(metadataBuilder: IMetadataBuilderInternal, name: string, description?: string) {
    this.#metadataBuilder = metadataBuilder;
    this.metadata.name = name;
    this.metadata.description = description;
  }

  _createProperty = <T extends IPropertyMetadata = IPropertyMetadata>(dataType: string, path: string, label: string | undefined, init?: (base: IPropertyMetadata) => T): T => {
    const baseProps: IPropertyMetadata = {
      dataType,
      path,
      label,
    };
    const property = isDefined(init) ? init(baseProps) : baseProps as T;

    if (this.metadata.properties === null) {
      this.metadata.properties = [];
    } else if (!Array.isArray(this.metadata.properties))
      throw new Error("properties must be an array");

    this.metadata.properties.push(property);
    return property;
  };

  add(dataType: string, path: string, label: string): this {
    this._createProperty(dataType, path, label);
    return this;
  }

  addString(path: string, label: string): this {
    return this.add(DataTypes.string, path, label);
  }

  addNumber(path: string, label: string): this {
    return this.add(DataTypes.number, path, label);
  }

  addDate(path: string, label: string): this {
    return this.add(DataTypes.date, path, label);
  }

  addDateTime(path: string, label: string): this {
    return this.add(DataTypes.dateTime, path, label);
  }

  addBoolean(path: string, label: string): this {
    return this.add(DataTypes.boolean, path, label);
  }

  addArray(path: string, label: string): this {
    this._createProperty(DataTypes.array, path, label);
    return this;
  }

  addAny(path: string, label: string): this {
    return this.add(DataTypes.any, path, label);
  }

  addCustom(path: string, label: string, typeDefinitionLoader: TypeDefinitionLoader, isNullable: boolean = false): this {
    this._createProperty<IObjectProperty>(DataTypes.object, path, label, (p) => ({ ...p, isNullable, typeDefinitionLoader }));
    return this;
  }

  addFunction(path: string, label: string): this {
    const nestedObject = this._createProperty<IFunctionProperty>(DataTypes.function, path, label);
    nestedObject.typeDefinitionLoader = (_ctx) => {
      return Promise.resolve({ typeName: '(...arguments: any) => any;', files: [] });
    };
    return this;
  }

  addObject(path: string, label: string | undefined, propertiesBuilder: PropertiesBuilder<this> | undefined): this {
    this._createProperty<IObjectProperty>(DataTypes.object, path, label, (p) => {
      const property = p as IObjectProperty;
      if (isDefined(propertiesBuilder)) {
        const builder = new ObjectMetadataBuilder(this.#metadataBuilder, path) as this;
        propertiesBuilder(builder);
        property.properties = builder.metadata.properties;
        property.typeDefinitionLoader = builder.metadata.typeDefinitionLoader as TypeDefinitionLoader;
      }
      return property;
    });

    return this;
  }

  addEntityAsync(path: string, label: string, entityType: string | IEntityTypeIdentifier): Promise<this> {
    const entityTypeId = getEntityTypeIdentifier(entityType);
    return this.#metadataBuilder.metadataFetcher(entityTypeId).then((response) => {
      if (!isDefined(response) || !isEntityMetadata(response))
        throw new Error(`Failed to resolve entity type '${entityType}'`);

      this._createProperty<IEntityProperty>(DataTypes.entityReference, path, label,
        (p) => ({
          ...p,
          fullClassName: response.fullClassName,
          entityType: response.entityType,
          entityModule: response.entityModule ?? undefined,

          // ToDo: AS - remove after implementation of module + name
          typeAccessor: response.typeAccessor,
          moduleAccessor: response.moduleAccessor,
        }));

      return this;
    });
  }

  addStandard(args: StandardConstantInclusionArgs | StandardConstantInclusionArgs[]): this {
    const itemsArr = Array.isArray(args) ? args : [args];
    itemsArr.forEach((item) => {
      const key = typeof (item) === 'string'
        ? item
        : item.uid;
      const name = typeof (item) === 'string'
        ? undefined
        : item.name;
      const descriptor = this.#metadataBuilder.standardProperties.get(key);
      if (isDefined(descriptor))
        descriptor.buildAction(this, name);
    });
    return this;
  }

  addAllStandard(exclusions?: string[]): this {
    this.#metadataBuilder.standardProperties.forEach((item, key) => {
      if (exclusions?.includes(key) === true || !item.includeByDefault)
        return;

      item.buildAction(this, undefined);
    });
    return this;
  }

  addRefList(path: string, refListId: IReferenceListIdentifier, label: string): this {
    const property = this._createProperty(DataTypes.referenceListItem, path, label);
    property.referenceListModule = refListId.module ?? undefined;
    property.referenceListName = refListId.name;
    return this;
  }

  setPropertiesLoader(loader: PropertiesLoader): this {
    if (isDefined(this.metadata.properties))
      throw new Error("Properties loader can be set only once");

    this.metadata.properties = loader;
    return this;
  }

  setProperties(properties: IPropertyMetadata[]): this {
    if (isDefined(this.metadata.properties))
      throw new Error("Properties can be set only once");

    this.metadata.properties = [...properties];
    return this;
  }

  setMethods(methods: IMethodMetadata[]): this {
    if (isDefined(this.metadata.methods))
      throw new Error("Methods can be set only once");

    this.metadata.methods = [...methods];
    return this;
  }

  setTypeDefinition(typeDefinitionLoader: TypeDefinitionLoader): this {
    this.metadata.typeDefinitionLoader = typeDefinitionLoader;
    return this;
  }

  addMetadataBuilder(): this {
    registerMetadataBuilderAction(this, 'metadataBuilder');
    return this;
  }

  build(): IObjectMetadata {
    return this.metadata;
  }
}

const getMetadataTypeDefinition: TypeDefinitionLoader = (): Promise<TypeDefinition> => {
  return Promise.resolve({
    typeName: "IMetadata",
    files: [{
      content: metadataSourceCode,
      fileName: "apis/metadata.d.ts",
    }],
  });
};

export class MetadataBuilder implements IMetadataBuilderInternal {
  readonly metadataFetcher: MetadataFetcher;

  readonly standardProperties: Map<string, WellKnownConstantDescriptor> = new Map<string, WellKnownConstantDescriptor>();

  environment: Environment;

  constructor(metadataFetcher: MetadataFetcher) {
    this.metadataFetcher = metadataFetcher;
    this.environment = Environment.None;
  }

  simpleType(): IMetadata {
    throw new Error("Method not implemented.");
  }

  entity(entityType: string): Promise<IObjectMetadata | null> {
    return this.metadataFetcher({ name: entityType, module: null });
  }

  anyObject = (): IMetadata => ({ dataType: 'any' });

  string = (): IMetadata => ({ dataType: 'string' });

  number = (): IMetadata => ({ dataType: 'number' });

  date = (): IMetadata => ({ dataType: 'date' });

  boolean = (): IMetadata => ({ dataType: 'boolean' });

  metadata(): IObjectMetadata {
    return this.object("IMetadata").setTypeDefinition(getMetadataTypeDefinition).build();
  }

  object = (name: string, description?: string): IObjectMetadataBuilder => {
    return new ObjectMetadataBuilder(this, name, description);
  };

  array = async (name: string, itemType: (builder: this) => Promise<IMetadata>, description?: string): Promise<IMetadata> => {
    const itemMetadata = await itemType(this);
    const arrayMetadata: IMetadata & IMemberType = {
      name: name,
      description: description,
      dataType: DataTypes.array,
      dataFormat: itemMetadata.dataType,
      itemsType: itemMetadata,
    };
    return arrayMetadata;
  };

  registerStandardProperty(key: string, buildAction: MetadataBuilderAction, includeByDefault = true): this {
    this.standardProperties.set(key, { buildAction, includeByDefault });
    return this;
  }

  isEntityAsync(entityType: string): Promise<boolean> {
    return this.metadataFetcher({ name: entityType, module: null }).then((response) => {
      return isDefined(response) && isEntityMetadata(response);
    });
  }
}
