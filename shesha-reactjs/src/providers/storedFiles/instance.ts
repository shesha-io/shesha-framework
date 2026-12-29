import { DownloadFileArgs, FileListReference, ReplaceFilePayload, StoredFileModel, UploadFileAsAttachmentArgs } from "../../utils/storedFile/models";
import { HttpClientApi } from "@/publicJsApis/apis/httpClient";
import { IStoredFileHelper, StoredFileHelper } from "../../utils/storedFile/storedFileHelper";
import { extractErrorMessage } from "@/utils/errors";
import { MessageInstance } from 'antd/es/message/interface';
import { DelayedUpdateClient } from "../delayedUpdateProvider/context";
import { STORED_FILES_DELAYED_UPDATE } from "../delayedUpdateProvider/models";
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';
import { nanoid } from "@/utils/uuid";
import { SubscribeFunc, SubscriptionManager } from "@/utils/subscriptions/subscriptionManager";
import { AttachmentsEditorEvents, IAttachmentsEditorInstance } from "./contexts";
import { fileListReferenceEqual, getFileExtension, storedFileDtoToModel } from "@/utils/storedFile/utils";
import { StoredFileDto } from "@/utils/storedFile/api-models";
import { FileAction, OnFileAction, OnFileDownloaded, OnFileListChanged } from "./models";
import { isOwnerReferenceValid } from "@/utils/entity";
import { isFile } from "@/utils/fileValidation";
import { RefObject } from "react";
import { firstNonEmptyString } from "@/utils/string";

export type StoredFilesProcessorArgs = {
  httpClient: HttpClientApi;
  message: MessageInstance;
  delayedUpdateClientRef: RefObject<DelayedUpdateClient | undefined>;
  isDesignerMode?: boolean;
};

export class AttachmentsEditorInstance implements IAttachmentsEditorInstance {
  #fileListReference: FileListReference | undefined;

  #fileList: StoredFileModel[] = [];

  #message: MessageInstance;

  #fileHelper: IStoredFileHelper;

  #delayedUpdateClientRef: RefObject<DelayedUpdateClient | undefined>;

  #onChange: OnFileListChanged | undefined;

  #onFileDownloaded: OnFileDownloaded | undefined;

  #onFileAction: OnFileAction | undefined;

  /** Bumped per fetch so an earlier response that lands late can be told apart and dropped. */
  #fetchGeneration = 0;

  #fetchFilesError = false;

  #subscriptionManager: SubscriptionManager<AttachmentsEditorEvents, IAttachmentsEditorInstance>;

  #isDesignerMode: boolean;

  constructor(args: StoredFilesProcessorArgs) {
    this.#message = args.message;
    this.#delayedUpdateClientRef = args.delayedUpdateClientRef;
    this.#fileHelper = new StoredFileHelper(args.httpClient);
    this.#subscriptionManager = new SubscriptionManager<AttachmentsEditorEvents, IAttachmentsEditorInstance>();
    this.#isDesignerMode = args.isDesignerMode ?? false;
  }

  subscribe: SubscribeFunc<AttachmentsEditorEvents, IAttachmentsEditorInstance> = (type, callback) => {
    return this.#subscriptionManager.subscribe(type, callback);
  };

  notifySubscribers = (types: AttachmentsEditorEvents[]): void => this.#subscriptionManager.notifySubscribers(types, this);

  get fileList(): StoredFileModel[] {
    return this.#fileList;
  };

  get fetchFilesError(): boolean {
    return this.#fetchFilesError;
  };

  private fetchFilesList = async (): Promise<void> => {
    if (!isDefined(this.#fileListReference))
      throw new Error('File list reference is not defined');

    /* A change of owner starts a fetch while an earlier one may still be in flight, and responses
       can land out of order. Only the newest may write: a stale one would otherwise show the
       previous record's files, and hand them to the field the Required rule reads. */
    const generation = ++this.#fetchGeneration;

    let files: StoredFileDto[];
    try {
      files = await this.#fileHelper.fetchFilesListAsync(this.#fileListReference);
    } catch (error) {
      console.error('AttachmentsEditorInstance.fetchFilesList failed', error);
      /* Report only if this is still the fetch anyone is waiting on — a superseded one failing says
         nothing about the current owner. Left unreported, the failure was silent: init launches
         this with `void`, so it became an unhandled rejection and the list simply stayed empty,
         indistinguishable from a record with no files. */
      if (generation === this.#fetchGeneration) {
        this.#fetchFilesError = true;
        this.notifySubscribers(['fileList']);
      }
      return;
    }

    if (generation !== this.#fetchGeneration) return;

    this.#fetchFilesError = false;
    this.#fileList = files.map((file) => storedFileDtoToModel(file));
    try {
      this.notifySubscribers(['fileList']);
    } catch (error) {
      console.error('AttachmentsEditorInstance.notifySubscribers failed', error);
    }

    /* The loaded list has to reach the form value too, or Required sees nothing on a record whose
       files are already stored. Not a user action, so the component's onChange script stays quiet. */
    this.#onChange?.(this.#fileList, false);
  };

  init = (fileListReference: FileListReference): void => {
    // skip initialization if it is already initialized with the same reference
    if (isDefined(this.#fileListReference) && fileListReferenceEqual(this.#fileListReference, fileListReference))
      return;

    this.#fileListReference = fileListReference;
    /* Before the branch, not inside it: an owner that resolves to nothing — or the designer, which
       never fetches — starts no request to supersede the one in flight, and its response would
       otherwise still land and show the previous owner's files. */
    this.invalidatePendingFetch();

    /* What is on screen describes the owner we are leaving. Kept until the new fetch resolves it
       would outlive a fetch that fails, or one that never starts, leaving one record's files — or a
       stale error — under another. The value goes with it, so Required cannot be satisfied by files
       that belong to a different record. Guarded so a first init, with nothing to clear, stays
       silent rather than announcing a change on every mount. */
    if (this.#fileList.length > 0 || this.#fetchFilesError) {
      this.#fileList = [];
      this.#fetchFilesError = false;
      this.notifySubscribers(['fileList']);
      this.#onChange?.(this.#fileList, false);
    }

    // Skip API calls in designer/config mode to prevent errors from incomplete data
    if (!this.#isDesignerMode && isOwnerReferenceValid(this.#fileListReference))
      void this.fetchFilesList();
  };

  setOnFileListChanged = (onChange: OnFileListChanged | undefined): void => {
    this.#onChange = onChange;
  };

  setOnFileDownloaded = (onFileDownloaded: OnFileDownloaded | undefined): void => {
    this.#onFileDownloaded = onFileDownloaded;
  };

  setOnFileAction = (onFileAction: OnFileAction | undefined): void => {
    this.#onFileAction = onFileAction;
  };

  /* Its own boundary, because the handler is consumer code and the calls sit inside the operations'
     try blocks: a throw from one would be caught as an operation failure, marking a file that
     uploaded fine as errored and reporting a failure that did not happen. Guarded the way
     notifySubscribers already is in fetchFilesList. */
  /* A fetch already in flight describes a state that no longer holds once the list is written
     locally, or once it is a different owner's list. Bumping the token is what the check in
     fetchFilesList tests against, so the response is dropped instead of overwriting the newer
     truth — resurrecting a deleted file, or discarding one just uploaded. */
  private invalidatePendingFetch = (): void => {
    this.#fetchGeneration++;
  };

  private notifyFileAction = (action: FileAction, file?: StoredFileModel | undefined): void => {
    try {
      this.#onFileAction?.(action, this.#fileList, file);
    } catch (error) {
      console.error('AttachmentsEditorInstance.onFileAction failed', error);
    }
  };

  private updateFileList = (updater: (files: StoredFileModel[]) => StoredFileModel[]): void => {
    this.#fileList = updater(this.#fileList);
    this.notifySubscribers(['fileList']);
  };

  private addFileToList = (file: StoredFileModel): void => {
    this.updateFileList((files) => [...files, file]);
  };

  private updateFileByUid = (uid: string, updater: (file: StoredFileModel) => StoredFileModel): void => {
    this.updateFileList((files) => files.map((f) => (f.uid === uid ? updater(f) : f)));
  };

  /**
   * Normalizes file identifier to handle both persisted IDs and temporary UIDs.
   * When a file is first uploaded, it has only a uid. After server persistence, it gets an id.
   * Callers may pass file.id || file.uid, so we need to find the file by matching either.
   * @param fileId - The file identifier (could be persisted id or temporary uid)
   * @returns The file matching the identifier, or undefined if not found
   */
  private findFileById = (fileId: string): StoredFileModel | undefined => {
    return this.#fileList.find((f) => f.id === fileId || f.uid === fileId);
  };

  /**
   * Updates a file by its id (persisted) or uid (temporary).
   * This handles cases where callers pass file.id || file.uid.
   */
  private updateFileByIdOrUid = (fileId: string, updater: (file: StoredFileModel) => StoredFileModel): void => {
    this.updateFileList((files) => files.map((f) => (f.id === fileId || f.uid === fileId ? updater(f) : f)));
  };

  uploadFile = async (args: { file: File }): Promise<void> => {
    const fileUid = nanoid();
    try {
      // Build the upload payload from the stored file list reference so the caller cannot
      // override owner properties that are managed by the component state.
      const uploadArgs: UploadFileAsAttachmentArgs = {
        file: args.file,
        ownerId: this.#fileListReference?.ownerId,
        ownerType: this.#fileListReference?.ownerType,
        ownerName: this.#fileListReference?.ownerName,
        filesCategory: this.#fileListReference?.filesCategory,
      };

      const { file, filesCategory, ownerId } = uploadArgs;
      if (!isFile(file))
        throw new Error('File is not a file');

      if (isNullOrWhiteSpace(ownerId) && !isDefined(this.#delayedUpdateClientRef.current))
        throw new Error("Delayed update client is mandatory if owner id is not defined");

      const newFile: StoredFileModel = {
        uid: fileUid,
        name: file.name,
        size: file.size,
        status: 'uploading',
        type: getFileExtension(file) ? `.${getFileExtension(file)}` : null,
        fileCategory: filesCategory ?? null,
        url: null,
        temporary: false,
        userHasDownloaded: false,
      };
      this.invalidatePendingFetch();
      this.addFileToList(newFile);

      const responseFile = await this.#fileHelper.uploadFileAsAttachmentAsync(uploadArgs);

      this.updateFileByUid(fileUid, () => storedFileDtoToModel(responseFile));

      if (responseFile.temporary && isDefined(this.#delayedUpdateClientRef.current))
        this.#delayedUpdateClientRef.current.addItem(STORED_FILES_DELAYED_UPDATE, responseFile.id, {
          ownerName: uploadArgs.ownerName,
        });

      this.#onChange?.(this.#fileList, true);
      this.notifyFileAction('upload', this.findFileById(fileUid));
    } catch (error) {
      console.error(error);

      const errorMessage = extractErrorMessage(error);
      this.updateFileByUid(fileUid, (file) => ({ ...file, status: 'error', error: errorMessage }));
      this.#message.error(`File upload failed. ${errorMessage}`);
    }
  };

  replaceFile = async (args: ReplaceFilePayload): Promise<void> => {
    const { fileId } = args;

    try {
      // Find the file to get its persisted id if available
      const file = this.findFileById(fileId);
      if (!isDefined(file)) {
        throw new Error(`File with id ${fileId} not found`);
      }

      // Use the persisted id for the API call if available, otherwise use the provided id
      const persistedId = firstNonEmptyString(file.id, fileId);
      const replaceArgs: ReplaceFilePayload = {
        ...args,
        fileId: persistedId,
      };

      this.invalidatePendingFetch();
      this.updateFileByIdOrUid(fileId, (file) => ({ ...file, status: 'uploading' }));

      const uploadedFile = await this.#fileHelper.replaceFileAsync(replaceArgs);

      this.updateFileByIdOrUid(fileId, () => storedFileDtoToModel(uploadedFile));

      this.#onChange?.(this.#fileList, true);
      this.notifyFileAction('replace', this.findFileById(fileId));

      this.#message.success(`File "${uploadedFile.name}" replaced successfully`);
    } catch (error) {
      console.error(error);

      const errorMessage = extractErrorMessage(error);
      this.updateFileByIdOrUid(fileId, (file) => ({ ...file, status: 'error', error: errorMessage }));
      this.#message.error(`File replacement failed. ${errorMessage}`);
    }
  };

  deleteFile = async (fileId: string): Promise<void> => {
    try {
      // Find the file to get its persisted id if available
      const file = this.findFileById(fileId);
      if (!isDefined(file)) {
        throw new Error(`File with id ${fileId} not found`);
      }

      // Use the persisted id for the API call if available, otherwise use the provided id
      const persistedId = firstNonEmptyString(file.id, fileId);

      this.invalidatePendingFetch();
      this.updateFileByIdOrUid(fileId, (file) => ({ ...file, status: 'removed' }));

      await this.#fileHelper.deleteFileByIdAsync(persistedId);

      // Remove using the original fileId to handle both id and uid lookups
      this.updateFileList((files) => files.filter((f) => f.id !== fileId && f.uid !== fileId));

      if (isDefined(this.#delayedUpdateClientRef.current))
        this.#delayedUpdateClientRef.current.removeItem(STORED_FILES_DELAYED_UPDATE, persistedId);

      this.#onChange?.(this.#fileList, true);
      this.notifyFileAction('delete', file);
    } catch (error) {
      console.error(error);

      const errorMessage = extractErrorMessage(error);
      this.updateFileByIdOrUid(fileId, (file) => ({ ...file, status: 'error', error: errorMessage }));
      this.#message.error(`File deletion failed. ${errorMessage}`);
    }
  };

  downloadZipFile = async (): Promise<void> => {
    if (isDefined(this.#fileListReference)) {
      const { ownerId, ownerType, filesCategory, ownerName } = this.#fileListReference;
      await this.#fileHelper.downloadZipByOwnerAsync({ ownerId, ownerType, filesCategory, ownerName });
    } else {
      const filesId = this.#fileList.map((f) => f.id).filter((f) => !isNullOrWhiteSpace(f));
      await this.#fileHelper.downloadZipByIdsAsync({ filesId });
    }

    this.updateFileList((files) => files.map((f) => ({ ...f, userHasDownloaded: true })));
    this.#onFileDownloaded?.(this.#fileList, true);
    this.notifyFileAction('download');
  };

  downloadFile = async (args: DownloadFileArgs): Promise<void> => {
    // Find the file to get its persisted id if available
    const file = this.findFileById(args.fileId);
    if (!isDefined(file)) {
      throw new Error(`File with id ${args.fileId} not found`);
    }

    // Use the persisted id for the API call if available, otherwise use the provided id
    const persistedId = firstNonEmptyString(file.id, args.fileId);
    const downloadArgs: DownloadFileArgs = {
      ...args,
      fileId: persistedId,
    };

    await this.#fileHelper.downloadFileAsync(downloadArgs);
    this.updateFileByIdOrUid(args.fileId, (file) => ({ ...file, userHasDownloaded: true }));
    this.#onFileDownloaded?.(this.#fileList, true);
    this.notifyFileAction('download', this.findFileById(args.fileId));
  };
}
