/* eslint @typescript-eslint/strict-boolean-expressions: "error" */
import { FC, PropsWithChildren, useCallback, useEffect, useMemo, useRef, useState } from "react";

import * as React from "react";
import { Monaco } from '@monaco-editor/react';
import { IDisposable, IPosition, IRange, Uri, UriComponents, editor, languages } from 'monaco-editor';
import { DataTypes } from "@/interfaces";
import { IModelMetadata, ModelTypeIdentifier, asPropertiesArray } from "@/interfaces/metadata";
import { CodeEditorMayHaveTemplate } from "./codeEditorMayHaveTemplate";
import { nanoid } from "@/utils/uuid";
import trimStart from 'lodash/trimStart';
import { isPosition, isRange } from "./utils";
import { useMetadataDispatcher } from "@/providers";
import { CODE_TEMPLATE_DEFAULTS, ICodeEditorProps } from "../models";
import { useStyles } from './styles';
import { Button } from "antd";
import { FileOutlined } from "@ant-design/icons";
import { SizableColumns } from "@/components/sizableColumns";
import { FileTree } from "./fileTree/fileTree";
import { buildCodeEditorEnvironmentAsync } from "./codeFiles";
import { useAsyncMemo } from "@/hooks/useAsyncMemo";
import { CodeEditorLoadingProgressor } from "../loadingProgressor";
import { Environment } from "@/publicJsApis/apis/metadataBuilder";
import { useIsDevMode } from "@/hooks/useIsDevMode";
import { useEffectOnce } from "@/hooks/useEffectOnce";
import { isNonEmptyArray } from "@/utils/array";
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';
import { withMonaco } from "./loaderWrapper";
import { firstNonEmptyString } from "@/utils/string";
import { NO_CONSOLE_OWNER, ScriptAnalyser, registerNoConsoleAnalyser } from "./scriptAnalyser";

interface EditorFileNamesState {
  modelFilePath: string;
  modelDir: string;
}

interface IEmbeddedCodeEditorWidget extends editor.ICodeEditor {
  getParentEditor: () => editor.ICodeEditor;
}
const isChildEditor = (editor: editor.ICodeEditor): editor is IEmbeddedCodeEditorWidget => {
  const typed = editor as IEmbeddedCodeEditorWidget;
  return isDefined(typed) && typeof (typed.getParentEditor) === 'function';
};

interface CodeWrapperProps extends PropsWithChildren {
  leftPane?: React.ReactElement | undefined;
}
const CodeWrapper: FC<CodeWrapperProps> = ({ children, leftPane }) => {
  const { styles } = useStyles();
  return (
    <SizableColumns
      sizes={isDefined(leftPane) ? [25, 75] : [0, 100]}
      minSize={isDefined(leftPane) ? 100 : 0}
      expandToMin={false}
      gutterSize={isDefined(leftPane) ? 8 : 0}
      gutterAlign="center"
      snapOffset={30}
      dragInterval={1}
      direction="horizontal"
      cursor="col-resize"
      className={styles.workspaceSplit}
    >
      <div className={isDefined(leftPane) ? styles.tree : undefined}>
        {leftPane}
      </div>
      <div className={styles.code}>
        {children}
      </div>
    </SizableColumns>
  );
};

//#region local utils

const prefixPath = (path: string, prefix: string): string => {
  if (!prefix)
    return path;

  return path.startsWith(prefix)
    ? path
    : prefix + "/" + trimStart(path, '/');
};

const prefixFilePath = (path: string): string => path;
const prefixLibPath = (path: string): string => path.indexOf("node_modules") === -1 ? prefixPath(path, "node_modules") : path;

//#endregion

/**
 * Client-side code editor. It may use `window` or `document` objects and should be wrapped in `React.Suspense` to prevent rendering on server side
 *
 * @param {ICodeEditorProps} props - the properties for the code editor
 * @return {ReactNode} the code editor component
 */
const CodeEditorClientSide: FC<ICodeEditorProps> = (props) => {
  const {
    value,
    onChange,
    availableConstants,
    resultType,
    fileName,
    path,
    wrapInTemplate,
    readOnly = false,
    style,
    templateSettings = CODE_TEMPLATE_DEFAULTS,
    environment = Environment.None,
  } = props;
  const monacoInst = useRef<Monaco>(undefined);
  const editorRef = useRef<editor.IStandaloneCodeEditor>(undefined);
  const [monacoInstance, setMonacoInstance] = useState<Monaco | undefined>(undefined);
  const [currentUri, setCurrentUri] = useState<UriComponents | undefined>(undefined);
  const { styles } = useStyles();
  const [activePane, setActivePane] = useState<string | null>(null);
  const [internalReadOnly, setInternalReadOnly] = useState(false);
  const isDevMode = useIsDevMode();

  const { getMetadata } = useMetadataDispatcher();

  const metadataFetcher = useCallback(async (typeId: ModelTypeIdentifier): Promise<IModelMetadata | null> => {
    return await getMetadata({ dataType: DataTypes.entityReference, modelType: typeId });
  }, [getMetadata]);

  const disposables = useRef<IDisposable[]>([]);
  const addDisposable = (disposable: IDisposable): void => {
    disposables.current.push(disposable);
  };
  useEffectOnce(() => {
    return () => {
      const subsCopy = [...disposables.current];
      subsCopy.forEach((s) => s.dispose());
    };
  });

  const [fallbackFileUid] = useState(() => nanoid());
  const fileNamesState = useMemo<EditorFileNamesState>(() => {
    const effectiveFileName = firstNonEmptyString(fileName, "index");
    let effectiveFolder = path;
    if (isNullOrWhiteSpace(effectiveFolder)) {
      effectiveFolder = fallbackFileUid;
    }
    effectiveFolder = trimStart(effectiveFolder, '/');

    const result: EditorFileNamesState = {
      modelFilePath: prefixFilePath(`${effectiveFolder}/${effectiveFileName}.ts`),
      modelDir: prefixFilePath(effectiveFolder),
    };

    return result;
  }, [path, fileName, fallbackFileUid]);

  const codeEditorEnvironment = useAsyncMemo(async () => {
    return await buildCodeEditorEnvironmentAsync({
      wrapInTemplate: wrapInTemplate ?? false,
      fileName: fileName ?? "",
      availableConstants,
      resultType,
      metadataFetcher,
      directory: fileNamesState.modelDir,
      environment,
      functionName: templateSettings.functionName ?? "func",
      useAsyncDeclaration: templateSettings.useAsyncDeclaration,
    });
  }, [wrapInTemplate,
    fileName,
    availableConstants,
    templateSettings.functionName,
    templateSettings.useAsyncDeclaration,
    resultType,
    metadataFetcher,
    environment]);

  useEffect(() => {
    if (!isDefined(monacoInstance))
      return undefined;
    const monaco = monacoInstance;

    const matchesScriptFile = (candidate: editor.ITextModel): boolean =>
      trimStart(candidate.uri.path, '/') === fileNamesState.modelFilePath;

    let registration: IDisposable | null = null;
    const registerIfPresent = (): void => {
      if (isDefined(registration))
        return;
      const model = monaco.editor.getModels().find(matchesScriptFile);
      if (isDefined(model))
        registration = registerNoConsoleAnalyser(monaco, model);
    };

    registerIfPresent();
    const creationSubscription = monaco.editor.onDidCreateModel(() => registerIfPresent());

    return () => {
      creationSubscription.dispose();
      registration?.dispose();
    };
  }, [monacoInstance, fileNamesState.modelFilePath]);

  const addExtraLib = (monaco: Monaco, content: string, filePath: string): IDisposable | null => {
    const uri = monaco.Uri.parse(filePath);
    let model = monaco.editor.getModel(uri);
    if (!isDefined(model)) {
      try {
        model = monaco.editor.createModel(content, "typescript", uri);
        addDisposable(model);
      } catch (error) {
        console.error('Failed to create model', { error, uri, content });
      }
    } else {
      const currentValue = model.getValue();
      if (currentValue !== content) {
        // content has been modified - sync model
        model.setValue(content);
      }
    }

    return model;
  };

  const setDiagnosticsOptions = (monaco: Monaco, options: languages.typescript.DiagnosticsOptions): void => {
    monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions(options);
    monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions(options);
  };

  const setCompilerOptions = (monaco: Monaco, options: languages.typescript.CompilerOptions): void => {
    const jsOptions = monaco.languages.typescript.javascriptDefaults.getCompilerOptions();
    monaco.languages.typescript.javascriptDefaults.setCompilerOptions({ ...jsOptions, ...options });

    const tsOptions = monaco.languages.typescript.typescriptDefaults.getCompilerOptions();
    monaco.languages.typescript.typescriptDefaults.setCompilerOptions({ ...tsOptions, ...options });
  };


  const initDiagnosticsOptions = (monaco: Monaco): void => {
    setDiagnosticsOptions(monaco, {
      // disable `A 'return' statement can only be used within a function body.(1108)`
      diagnosticCodesToIgnore: [1108, 1046],
    });
    setCompilerOptions(monaco, {
      moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
      module: monaco.languages.typescript.ModuleKind.ESNext,
      target: monaco.languages.typescript.ScriptTarget.ESNext,
      allowNonTsExtensions: true,
      baseUrl: './',
      allowSyntheticDefaultImports: true,
      strictNullChecks: true,
    });
  };

  const isInitialPath = (path?: string): boolean => {
    if (isNullOrWhiteSpace(path))
      return false;

    const normalizedPath = trimStart(path, '/');
    return fileNamesState.modelFilePath === normalizedPath;
  };

  const navigateToModel = (fileUri?: UriComponents, selectionOrPosition?: IRange | IPosition): void => {
    if (!isDefined(monacoInst.current) || !isDefined(editorRef.current) || !isDefined(fileUri))
      return;

    const model = monacoInst.current.Uri.isUri(fileUri)
      ? monacoInst.current.editor.getModel(fileUri)
      : null;
    editorRef.current.setModel(model);

    if (isRange(selectionOrPosition)) {
      editorRef.current.setSelection(selectionOrPosition, '');
      editorRef.current.revealLineInCenter(selectionOrPosition.startLineNumber);
    }
    if (isPosition(selectionOrPosition)) {
      editorRef.current.setPosition(selectionOrPosition, '');
      editorRef.current.revealLineInCenter(selectionOrPosition.lineNumber);
    }

    editorRef.current.focus();

    const newInternalReadOnly = !isInitialPath(fileUri.path);
    if (newInternalReadOnly !== internalReadOnly)
      setInternalReadOnly(newInternalReadOnly);
  };

  const onEditorMount = (editor: editor.IStandaloneCodeEditor, monaco: Monaco): void => {
    if (!isDefined(codeEditorEnvironment))
      throw new Error('Code editor environment is not ready');

    editorRef.current = editor;
    monacoInst.current = monaco;
    setMonacoInstance(monaco);

    initDiagnosticsOptions(monaco);

    monaco.editor.registerEditorOpener({
      openCodeEditor(_source: editor.ICodeEditor, resource: Uri, selectionOrPosition?: IRange | IPosition) {
        if (!isDevMode)
          return false;

        navigateToModel(resource, selectionOrPosition);
        return true;
      },
    });

    // init editor
    const registerFile = (fileName: string, content: string): void => {
      addExtraLib(monaco, content, fileName.startsWith('/') ? fileName : prefixLibPath(fileName));
    };
    const { sourceFiles } = codeEditorEnvironment;

    sourceFiles.forEach((sourceFile) => {
      registerFile(sourceFile.filePath, sourceFile.content);
    });

    const createEditorSubscription = monaco.editor.onDidCreateEditor((newEditor) => {
      if (isChildEditor(newEditor)) {
        const changeModelSubscription = newEditor.onDidChangeModel(() => {
          const parent = newEditor.getParentEditor();
          if (parent === editorRef.current) {
            newEditor.updateOptions({
              readOnly: true,
            });
          }
        });
        addDisposable(changeModelSubscription);
      }
    });
    addDisposable(createEditorSubscription);

    const { template } = codeEditorEnvironment;
    if (isDefined(template) && isDefined(availableConstants) && typeof (availableConstants) !== "function" && asPropertiesArray(availableConstants.properties, []).length > 0)
      editor.trigger(null, 'editor.fold', { selectionLines: [0] });

    const model = editor.getModel();
    setCurrentUri(model?.uri);

    const applyDeprecatedDecorations = (): void => {
      if (!isDefined(model))
        return;
      const markers = monaco.editor.getModelMarkers({ resource: model.uri });
      const deprecatedMarkers = markers.filter((m) => (
        (
          (typeof m.code === 'string' && m.code === '6385') ||
          (typeof m.code === 'object' && m.code.value === '6385') ||
          m.message.includes('deprecated')
        ) &&
        m.severity !== Number(monaco.MarkerSeverity.Warning)
      ));
      if (isNonEmptyArray(deprecatedMarkers)) {
        deprecatedMarkers.forEach((marker) => {
          marker.severity = monaco.MarkerSeverity.Warning;
        });
        monaco.editor.removeAllMarkers('typescript');
        monaco.editor.setModelMarkers(model, 'typescript', markers.filter((marker) => marker.owner !== NO_CONSOLE_OWNER));
      }
    };

    monaco.editor.onDidChangeMarkers(() => applyDeprecatedDecorations());
    if (isDefined(model))
      model.onDidChangeContent(() => setTimeout(applyDeprecatedDecorations, 100));
    setTimeout(applyDeprecatedDecorations, 500);
  };

  const onExplorerClick = (): void => {
    if (activePane !== "explorer")
      setCurrentUri(editorRef.current?.getModel()?.uri);

    setActivePane(activePane === "explorer" ? null : "explorer");
  };

  const onFileSelect = (fileUri?: UriComponents): void => {
    navigateToModel(fileUri);
  };

  const showTree = isDevMode && (props.language === 'typescript' || props.language === 'javascript');
  const showAnalyser = props.language === 'typescript' || props.language === 'javascript';
  const finalReadOnly = readOnly || internalReadOnly;

  const renderCodeEditor = (): React.JSX.Element => {
    return isDefined(codeEditorEnvironment)
      ? (
        <div className={styles.editorColumn}>
          <div className={styles.editorPane}>
            <CodeEditorMayHaveTemplate
              path={fileNamesState.modelFilePath}
              language={props.language}
              theme="vs-dark"
              value={value ?? ""}
              onChange={onChange}
              options={{
                automaticLayout: true,
                readOnly: finalReadOnly,
              }}
              onMount={onEditorMount}
              template={codeEditorEnvironment.template}
            />
          </div>
          {showAnalyser && isDefined(monacoInstance) && (
            <ScriptAnalyser
              key={fileNamesState.modelFilePath}
              monaco={monacoInstance}
              filePath={fileNamesState.modelFilePath}
              onNavigate={navigateToModel}
            />
          )}
        </div>
      )
      : <CodeEditorLoadingProgressor message="Load environment..." />;
  };

  return showTree
    ? (
      <div className={styles.codeEditor} style={{ minHeight: "300px", height: "80vh", width: "100%", ...style }}>
        <div className={styles.sider}>
          <Button
            block
            type="link"
            icon={<FileOutlined />}
            size="large"
            style={{ border: 'none' }}
            onClick={onExplorerClick}
            className={activePane === "explorer" ? "active" : "inactive"}
          />
        </div>
        <div className={styles.workspace}>
          <CodeWrapper
            leftPane={activePane === "explorer" && isDefined(monacoInstance)
              ? (
                <FileTree
                  monaco={monacoInstance}
                  onSelect={onFileSelect}
                  defaultSelection={currentUri}
                />
              )
              : undefined}
          >
            {renderCodeEditor()}
          </CodeWrapper>
        </div>
      </div>
    )
    : (
      <div style={{ minHeight: "300px", height: "80vh", width: "100%", ...style }}>
        {renderCodeEditor()}
      </div>
    );
};

export default withMonaco(CodeEditorClientSide);
