import { isNotEmpty, isNullOrWhiteSpace } from '@/utils/nullables';

export const getNoteValidationError = (value: string, minLength?: number, maxLength?: number): string => {
  if (isNullOrWhiteSpace(value))
    return `Please enter some text before saving`;

  if (isNotEmpty(minLength) && value.length < minLength) {
    return `Minimum ${minLength} characters required`;
  }
  if (isNotEmpty(maxLength) && value.length > maxLength) {
    return `Maximum ${maxLength} characters allowed`;
  }
  return '';
};
