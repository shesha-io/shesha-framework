import qs from "qs";
import { HttpClientApi } from "@/publicJsApis/apis/httpClient";
import { FormsManager } from "./manager";
import { IAbpWrappedGetEntityResponse } from "@/interfaces/gql";
import { FormConfigurationDto } from "@/providers/form/api";
import { evaluateString } from "@/providers/form/utils";
import { nanoid } from "@/utils/uuid";
import { GenerationLogicFactory } from "./generation-logic/factory";
import { FormMetadataHelper } from "./generation-logic/formMetadataHelper";
import { IMetadataDispatcher } from "@/providers/metadataDispatcher/contexts";
import { FormBuilderFactory } from "@/form-factory/interfaces";
import { isValidGuid } from "@/components/formDesigner/components/utils";
import { isNullOrWhiteSpace } from "@/utils";

import { isDefined } from '@/utils/nullables';

export interface IFormsApi {
  /**
   * Prepare form markup using form template
   *
   * Uses reflection to instantiate the appropriate GenerationLogic implementation
   * based on the template type. Different templates (like DetailsViewGenerationLogic
   * or TableViewGenerationLogic) will have specialized processing for adding
   * components based on the modelType and other replacements.
   *
   * @param templateId The GUID of the form template to use. Returns an empty markup if it's not a valid GUID.
   * @param replacements An object with properties to replace in the template, including modelType
   * @returns Promise resolving to the processed markup string
   */
  prepareTemplateAsync: (templateId: string, replacements: object) => Promise<string>;
}

/**
 * Forms API.
 */
export class FormsApi implements IFormsApi {
  readonly _formsManager: FormsManager;

  readonly _httpClient: HttpClientApi;

  readonly _generationLogicFactory: GenerationLogicFactory;

  readonly _entityMetadataHelper: FormMetadataHelper;

  constructor(httpClient: HttpClientApi, metadataDispatcher: IMetadataDispatcher, fbf: FormBuilderFactory) {
    this._formsManager = new FormsManager(httpClient);
    this._httpClient = httpClient;
    this._generationLogicFactory = new GenerationLogicFactory(fbf);

    this._entityMetadataHelper = new FormMetadataHelper(metadataDispatcher);
  }

  private buildTemplateUrl = (templateId: string): string | undefined => {
    return isValidGuid(templateId)
      ? `/api/services/Shesha/FormConfiguration/Get?${qs.stringify({ id: templateId })}`
      : undefined;
  };

  prepareTemplateAsync = (templateId: string, replacements: object | undefined): Promise<string> => {
    if (!templateId)
      return Promise.resolve('');

    const url = this.buildTemplateUrl(templateId.trim());
    if (isNullOrWhiteSpace(url))
      return Promise.resolve('');
    return this._httpClient
      .get<IAbpWrappedGetEntityResponse<FormConfigurationDto>>(url)
      .then(async (response) => {
        const template = response.data.result;
        if (!isDefined(template)) {
          return '';
        }

        const markup = template.markup;

        const enhancedReplacements = {
          NEW_KEY: nanoid(),
          GEN_KEY: nanoid(),
          ...(replacements ?? {}),
        };

        try {
          if (isNullOrWhiteSpace(markup)) {
            throw new Error('Markup parameter is required');
          }
          if (!isDefined(replacements)) {
            throw new Error('Replacements parameter is required');
          }
          // Determine the correct generation logic for this template
          const generationLogic = this._generationLogicFactory.getGenerationLogic(template);

          // Process the template using the appropriate generation logic
          const preparedMarkup = await generationLogic.processTemplate(
            markup,
            replacements,
            this._entityMetadataHelper,
          );
          return preparedMarkup;
        } catch (error) {
          console.error('Error preparing template markup:', error);

          // In case of error, fall back to basic string replacement
          return evaluateString(markup ?? '', enhancedReplacements, true);
        }
      });
  };
}
