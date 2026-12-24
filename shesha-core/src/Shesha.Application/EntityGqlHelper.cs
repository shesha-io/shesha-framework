using Abp.Application.Services.Dto;
using Abp.Dependency;
using Abp.Domain.Entities;
using Abp.Extensions;
using Abp.Reflection;
using Abp.Runtime.Validation;
using GraphQL;
using Shesha.Application.Services.Dto;
using Shesha.Configuration.Runtime;
using Shesha.Domain;
using Shesha.DynamicEntities.Cache;
using Shesha.DynamicEntities.Dtos;
using Shesha.Exceptions;
using Shesha.Extensions;
using Shesha.GraphQL.Helpers;
using Shesha.GraphQL.Middleware;
using Shesha.GraphQL.Mvc;
using Shesha.GraphQL.Provider;
using Shesha.Metadata;
using Shesha.Reflection;
using Shesha.Utilities;
using Shesha.Web;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace Shesha
{
    public class EntityGqlHelper<TEntity, TPrimaryKey>: IEntityGqlHelper<TEntity, TPrimaryKey>, ITransientDependency
        where TEntity : class, IEntity<TPrimaryKey> 
        where TPrimaryKey : notnull
    {
        /// <summary>
        /// GraphQL document executer
        /// </summary>
        public IDocumentExecuter DocumentExecuter { get; set; }
        public ISchemaContainer SchemaContainer { get; set; }
        public IEntityConfigCache EntityConfigCache { get; set; }
        public IEntityTypeConfigurationStore EntityConfigurationStore { get; set; }
        public ITypeFinder TypeFinder { get; set; }

        public async Task<GraphQLDataResult<PagedResultDto<TEntity>>> QueryAllAsync(PropsFilteredPagedAndSortedResultRequestDto input)
        {
            var schemaName = StringHelper.ToCamelCase(typeof(TEntity).Name);

            var schema = await SchemaContainer.GetOrDefaultAsync(schemaName);
            var httpContext = AppContextHelper.Current;

            var properties = string.IsNullOrWhiteSpace(input.Properties)
                ? await GetGqlTopLevelPropertiesAsync(true)
                : await CleanupPropertiesAsync(input.Properties);

            var query = $@"query getAll($filter: String, $quickSearch: String, $quickSearchProperties: [String], $sorting: String, $skipCount: Int, $maxResultCount: Int, $specifications: [String]){{
              {schemaName}List(input: {{ filter: $filter, quickSearch: $quickSearch, quickSearchProperties: $quickSearchProperties, sorting: $sorting, skipCount: $skipCount, maxResultCount: $maxResultCount, specifications: $specifications }}){{
                totalCount
                items {{
                    {properties}
                }}
              }}
            }}";

            var result = await DocumentExecuter.ExecuteAsync(s =>
            {
                s.Schema = schema;

                s.Query = query;
                s.Variables = new Inputs(new Dictionary<string, object?> {
                    { "filter", input.Filter },
                    { "specifications", input.Specifications },
                    { "quickSearch", input.QuickSearch },
                    { "quickSearchProperties", ExtractPropertiesInDotNotation(properties) },
                    { "sorting", input.Sorting },
                    { "skipCount", input.SkipCount },
                    { "maxResultCount", input.MaxResultCount },
                });

                if (httpContext != null)
                {
                    s.RequestServices = httpContext.RequestServices;
                    s.UserContext = new GraphQLUserContext
                    {
                        User = httpContext.User,
                    };
                    s.CancellationToken = httpContext.RequestAborted;
                }
            });

            if (result.Errors != null)
            {
                var validationResults = result.Errors.Select(e => new ValidationResult(e.FullMessage())).ToList();
                throw new AbpValidationException(string.Join("\r\n", validationResults.Select(r => r.ErrorMessage)), validationResults);
            }

            var res = new GraphQLDataResult<PagedResultDto<TEntity>>(result);
            return res;
        }

        public async Task<GraphQLDataResult<TEntity>> QueryAsync(GetDynamicEntityInput<TPrimaryKey> input)
        {
            var schemaName = StringHelper.ToCamelCase(typeof(TEntity).Name);

            var schema = await SchemaContainer.GetOrDefaultAsync(schemaName);
            var httpContext = AppContextHelper.Current;

            var properties = string.IsNullOrWhiteSpace(input.Properties)
                    ? await GetGqlTopLevelPropertiesAsync()
                    : await CleanupPropertiesAsync(input.Properties);

            var query = input.Id.GetType() == typeof(Int64)
                || input.Id.GetType() == typeof(Int32)
                || input.Id.GetType() == typeof(int)
                ? $@"query{{{schemaName}(id: {input.Id}) {{{properties}}}}}"
                : $@"query{{{schemaName}(id: ""{input.Id}"") {{{properties}}}}}";

            var result = await DocumentExecuter.ExecuteAsync(s =>
            {
                s.Schema = schema;

                s.Query = query;

                if (httpContext != null)
                {
                    s.RequestServices = httpContext.RequestServices;
                    s.UserContext = new GraphQLUserContext
                    {
                        User = httpContext.User,
                    };
                    s.CancellationToken = httpContext.RequestAborted;
                }
            });

            if (result.Errors != null)
            {
                if (result.Errors.Count() == 1 && result.Errors.First().InnerException is EntityNotFoundException notFoundException)
                    throw notFoundException;

                var validationResults = result.Errors.Select(e => new ValidationResult(e.FullMessage())).ToList();
                throw new AbpValidationException(string.Join("\r\n", validationResults.Select(r => r.ErrorMessage)), validationResults);
            }

            return new GraphQLDataResult<TEntity>(result);
        }

        private async Task<string> GetGqlTopLevelPropertiesAsync(bool fullReference = false)
        {
            var sb = new StringBuilder();
            var allEntityProps = await EntityConfigCache.GetEntityPropertiesAsync(typeof(TEntity));
            var properties = allEntityProps.NotNull()
                .Where(x => !x.Suppress)
                .ToList();

            foreach (var property in properties)
            {
                var isEntityList = property.DataType == DataTypes.Array && (property.DataFormat == ArrayFormats.EntityReference || property.DataFormat == ArrayFormats.ManyToManyEntities);
                if (isEntityList)
                    continue;

                AppendProperty(sb, property, fullReference);
            }

            sb.AppendLine("id");

            sb.AppendLine(EntityConstants.ClassNameField);
            sb.AppendLine(EntityConstants.DisplayNameField);

            return sb.ToString();
        }

        private async Task<string> CleanupPropertiesAsync(string properties)
        {
            if (string.IsNullOrWhiteSpace(properties))
                return properties;

            var regex = new Regex(@"[\s,]+");
            var propList = regex.Split(properties.Replace("{", " { ").Replace("}", " } ")).Select(p => StringHelper.ToCamelCase(p));

            var sb = new StringBuilder();
            await AppendPropertiesAsync(sb, typeof(TEntity).GetRequiredFullName(), propList.Where(x => !x.IsNullOrWhiteSpace()).ToList());

            return "id " + sb.ToString();
        }

        private async Task AppendPropertiesAsync(StringBuilder sb, string entityType, List<string> propList)
        {
            int i = 0;
            var entityConfig = EntityConfigurationStore.Get(entityType);

            var propConfigs = entityConfig != null
                ? await EntityConfigCache.GetEntityPropertiesAsync(entityConfig.EntityType.GetRequiredFullName())
                : null;

            while (i < propList.Count)
            {
                var prop = propList[i];
                var propConfig = propConfigs?.FirstOrDefault(x => x.Name.ToLower() == prop.ToLower());

                if (i + 1 < propList.Count && propList[i + 1] == "{")
                {
                    int brace = 1;
                    var innerProps = new List<string>();

                    i = i + 2;
                    while (brace > 0)
                    {
                        if (propList[i] == "{") brace++;
                        if (propList[i] == "}") brace--;
                        if (brace > 0) innerProps.Add(propList[i]);
                        i++;
                    }
                    if (propConfig == null
                        || propConfig.DataType == DataTypes.EntityReference && propConfig.EntityFullClassName.IsNullOrWhiteSpace()
                        || propConfig.DataType == DataTypes.Object && IsConfigurationItemIdentifier(propConfig.EntityFullClassName)
                        )
                        sb.Append(prop + " { " + string.Join(" ", innerProps) + " } ");
                    else
                    {
                        sb.Append(prop);
                        // skip Json properties because only whole Json data is allowed to be retrieved
                        if (propConfig.DataType != DataTypes.Object && !string.IsNullOrWhiteSpace(propConfig.EntityFullClassName))
                        {
                            sb.Append(" { id ");
                            await AppendPropertiesAsync(sb, propConfig.EntityFullClassName, innerProps.Where(x => !x.IsNullOrWhiteSpace()).ToList());
                            sb.Append(" } ");
                        }
                        else
                            sb.Append(" ");
                    }
                    continue;
                }
                if (propConfig != null)
                    AppendProperty(sb, propConfig);
                else
                    sb.Append($"{prop} ");
                i++;
            }
        }

        private bool IsConfigurationItemIdentifier(string typeName)
        {
            var type = TypeFinder?.Find(t => t.FullName == typeName).FirstOrDefault();
            return type != null && typeof(ConfigurationItemIdentifier).IsAssignableFrom(type);
        }

        private List<string> ExtractPropertiesInDotNotation(string properties)
        {
            return string.IsNullOrWhiteSpace(properties)
                ? new List<string>()
                : GraphQLHelper.GraphQLSelectionSetToDotNotation(properties);
        }

        private void AppendProperty(StringBuilder sb, EntityPropertyDto property, bool fullReference = false)
        {
            // todo: use FieldNameConverter to get correct case of the field names
            var propertyName = StringHelper.ToCamelCase(property.Name);

            switch (property.DataType)
            {
                case DataTypes.Array:
                    switch (property.DataFormat)
                    {
                        case ArrayFormats.Simple:
                        case ArrayFormats.ChildObjects:
                        case ArrayFormats.MultivalueReferenceList:
                            sb.AppendLine(propertyName);
                            break;
                        case ArrayFormats.EntityReference:
                        case ArrayFormats.ManyToManyEntities:
                            sb.Append(propertyName);
                            sb.AppendLine(" {id _className _displayName} ");
                            break;

                            // todo: implement other types
                    }
                    break;
                case DataTypes.EntityReference:
                case DataTypes.File:
                    if (fullReference || property.EntityFullClassName.IsNullOrWhiteSpace())
                    {
                        // GenericEntityReference
                        //sb.AppendLine($"{propertyName}: {propertyName}");
                        sb.Append(propertyName);
                        sb.AppendLine(" {id _className _displayName} ");
                    }
                    else
                        // EntityReference
                        sb.AppendLine($"{propertyName}: {propertyName}{nameof(IEntity.Id)}");
                    break;
                default:
                    sb.AppendLine(propertyName);
                    break;
            }
        }
    }
}
