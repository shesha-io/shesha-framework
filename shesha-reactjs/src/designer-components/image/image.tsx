import { FC, useCallback, useEffect, useMemo, useState } from 'react';
import * as React from 'react';
import { App, Button, Image, Tooltip, Upload, UploadProps } from 'antd';
import { isFileTypeAllowed } from '@/utils/fileValidation';
import { DeleteOutlined, UploadOutlined } from '@ant-design/icons';
import { useStyles } from './styles';
import { useFileUploadWithStateOrUndefined } from '@/providers/storedFile';
import { useSheshaApplication } from '@/providers/sheshaApplication';
import { toBase64 } from '@/providers/form/utils';

import { isDefined, isNotEmpty, isNotNullOrWhiteSpace } from '@/utils/nullables';

export type ImageSourceType = 'url' | 'storedFile' | 'base64';

export interface IImageFieldProps {
  value?: string | undefined;
  onChange?: ((newValue: string | null) => void) | undefined;
  readOnly: boolean;
  imageSource?: ImageSourceType | undefined;
  styles: React.CSSProperties;
  allowPreview?: boolean | undefined;
  allowedFileTypes?: string[] | undefined;
  alt?: string | undefined;
}

export const ImageField: FC<IImageFieldProps> = (props) => {
  const { imageSource, value, allowPreview = false, styles, onChange, allowedFileTypes } = props;

  const readOnly = props.readOnly || props.imageSource === 'url';

  const { styles: classes } = useStyles();

  const { uploadFile, deleteFile, fileInfo } = useFileUploadWithStateOrUndefined() ?? {};
  const { backendUrl, httpHeaders } = useSheshaApplication();
  const { message } = App.useApp();

  const [fileUrl, setFileUrl] = useState<string>();

  const isStoredFile = imageSource === 'storedFile';
  const isRawUrl = imageSource === 'url' && isNotNullOrWhiteSpace(value);
  const isBase64 = imageSource === 'base64' && isNotNullOrWhiteSpace(value);

  const fetchStoredFile = useCallback((url: string): void => {
    fetch(`${backendUrl}${url}`,
      { headers: { ...httpHeaders, "Content-Type": "application/octet-stream" } })
      .then((response) => {
        return response.blob();
      })
      .then((blob) => {
        setFileUrl(URL.createObjectURL(blob));
      }).catch((error) => {
        console.error('Failed to fetch stored file', error);
        throw error;
      });
  }, [backendUrl, httpHeaders]);

  useEffect(() => {
    if (isStoredFile) {
      if (isNotNullOrWhiteSpace(fileInfo?.url))
        fetchStoredFile(fileInfo.url);
      else
        if (!isDefined(fileInfo))
          setFileUrl(undefined);
    }
  }, [isStoredFile, fileInfo, fetchStoredFile]);

  const content = useMemo(() => {
    return isRawUrl
      ? value
      : isBase64
        ? value
        : isStoredFile && isNotNullOrWhiteSpace(fileUrl)
          ? fileUrl
          : null;
  }, [isRawUrl, value, isBase64, isStoredFile, fileUrl]);

  const onRemove = (): void => {
    if (imageSource === 'base64') {
      if (isDefined(onChange))
        onChange(null);
    } else if (imageSource === 'storedFile') {
      deleteFile?.().catch((error) => {
        console.error('Failed to delete file', error);
        throw error;
      });
    }
  };

  const uploadProps: UploadProps = {
    ...(isDefined(props.allowedFileTypes) ? { accept: props.allowedFileTypes.join(',') } : {}),
    showUploadList: false,
    beforeUpload: async (file) => {
      if (isDefined(allowedFileTypes) && !isFileTypeAllowed(file.name, allowedFileTypes)) {
        message.error(`File type not allowed. Only ${allowedFileTypes.join(', ')} files are accepted.`);
        return Upload.LIST_IGNORE;
      }

      if (imageSource === 'base64') {
        if (isDefined(onChange))
          onChange(await toBase64(file));
      } else if (imageSource === 'storedFile') {
        await uploadFile?.({ file: file });
      }
      return false;
    },
    fileList: [],
  };

  return (
    <div className={classes.imageWrapper}>
      {isNotEmpty(content) ? ((
        <Image
          src={content}
          alt={props.alt}
          width={styles.width}
          height={styles.height}
          preview={allowPreview}
          style={styles}
        />
      )) : content}
      {!readOnly && (
        <>
          <div style={isNotNullOrWhiteSpace(content) ? { position: 'absolute', top: 'calc(50% - 50px)', left: 'calc(50% - 40px)' } : {}}>
            <Upload
              {...uploadProps}
            >
              {isNotEmpty(content) ? (<Tooltip title="Upload"><Button shape="circle" ghost icon={<UploadOutlined />} /></Tooltip>) : content}
              {!isNotNullOrWhiteSpace(content) && <Button icon={<UploadOutlined />} type="link">(press to upload)</Button>}
            </Upload>
          </div>
          <div style={{ position: 'absolute', top: 'calc(50% - 50px)', left: 'calc(50% + 10px)' }}>
            {isNotEmpty(content) ? (<Tooltip title="Remove"><Button shape="circle" ghost icon={<DeleteOutlined />} onClick={onRemove} /></Tooltip>) : content}
          </div>
        </>
      )}
    </div>
  );
};
