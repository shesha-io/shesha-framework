import { IDocumentInstance, DocumentType, DocumentDefinition, LoadingStatus, ForceRenderFunc, DocumentFlags, DocumentInstanceFactoryArgs, DocumentLoader, DocumentSaver } from "../models";

import { isDefined } from '@/utils/nullables';

export type DocumentInstanceArgs = DocumentInstanceFactoryArgs & {
  definition: DocumentDefinition;
  itemType: string;
  discriminator: string;
};

export class DocumentInstance implements IDocumentInstance {
  itemId: string;

  label: string;

  type: DocumentType = 'ci';

  itemType: string;

  discriminator: string;

  flags: DocumentFlags;

  moduleId: string;

  moduleName: string;

  applicationId: string | undefined;

  applicationName: string | undefined;

  definition: DocumentDefinition;

  loadingState: LoadingStatus;

  isDataModified: boolean = false;

  isHistoryVisible: boolean;

  constructor(args: DocumentInstanceArgs) {
    this.definition = args.definition;
    this.itemType = args.itemType;
    this.discriminator = args.discriminator;
    this.itemId = args.itemId;
    this.label = args.label;
    this.moduleId = args.moduleId;
    this.moduleName = args.moduleName;
    this.applicationId = args.applicationId;
    this.applicationName = args.applicationName;
    this.flags = args.flags ?? {
      isCodeBased: false,
      isCodegenPending: false,
      isUpdated: false,
      isUpdatedByMe: false,
      isExposed: false,
    };
    this.loadingState = 'waiting';

    this.isHistoryVisible = false;
  }

  private _loader: DocumentLoader | undefined = undefined;

  setLoader = (loader: DocumentLoader | undefined): void => {
    this._loader = loader;
  };

  reloadDocumentAsync = async (): Promise<void> => {
    if (isDefined(this._loader)) {
      this.loadingState = 'loading';
      try {
        await this._loader();
      } catch (error) {
        this.loadingState = 'failed';
        throw error;
      }
      this.loadingState = 'ready';
    } else
      this.loadingState = 'ready';
  };

  private _saver: DocumentSaver | undefined = undefined;

  setSaver = (saver: DocumentSaver | undefined): void => {
    this._saver = saver;
  };

  saveAsync = async (): Promise<void> => {
    if (!isDefined(this._saver))
      throw new Error('Saver is not defined');

    await this._saver();
  };

  toolbarForceRender?: ForceRenderFunc;
}
