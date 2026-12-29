import { isDefined } from '@/utils/nullables';
/**
 * Validates if a file is allowed based on configured file types
 * @param fileName The name of the file to validate
 * @param allowedFileTypes Array of allowed file extensions (e.g., ['.png', '.jpg'])
 * @returns true if file is allowed, false otherwise
 */
export const isFileTypeAllowed = (fileName: string, allowedFileTypes?: string[]): boolean => {
  if (!isDefined(allowedFileTypes) || allowedFileTypes.length === 0) {
    return true;
  }

  const fileExt = fileName.substring(fileName.lastIndexOf('.')).toLowerCase();
  return allowedFileTypes.some((type) => fileExt === type.toLowerCase());
};

export const isFile = (value: File | Blob | string): value is File => {
  return value instanceof File;
};
