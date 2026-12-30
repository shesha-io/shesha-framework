import findLastIndex from 'lodash/findLastIndex';
import { nanoid } from '@/utils/uuid';
import { IWizardSequence, IWizardStepProps } from './models';
import { IStyleValue } from "@/providers/form/models";
import { CSSProperties } from 'react';
import { DEFAULT_FONT_TYPE } from '@/designer-components/_settings/utils/font/utils';

import { undefinedIfEmpty } from '@/utils/nullables';

type StepDescriptionGetter = (description: string, index: number) => string;
export const getStepDescritpion =
  (show: boolean, sequence: IWizardSequence | undefined, currentIndex: number): StepDescriptionGetter => (description: string, index: number): string => {
    if (show) {
      switch (true) {
        case index === currentIndex:
          return undefinedIfEmpty(sequence?.active) ?? ('');

        case index > currentIndex:
          return undefinedIfEmpty(sequence?.pending) ?? ('');

        case index > currentIndex:
          return undefinedIfEmpty(sequence?.finished) ?? ('');

        default:
          return undefinedIfEmpty(sequence?.finished) ?? ('');
      }
    }

    return description;
  };

type ButtonStyleGetter = (type: 'back' | 'cancel' | 'next') => CSSProperties;
export const getWizardButtonStyle =
  (buttonsLayout: 'left' | 'right' | 'spaceBetween'): ButtonStyleGetter => (type: 'back' | 'cancel' | 'next') => {
    const left = { marginLeft: '8px' };
    const right = { marginRight: '8px' };

    switch (type) {
      case 'back':
        if (buttonsLayout === 'right') {
          return {};
        }

        return right;

      case 'cancel':
        if (buttonsLayout === 'left') {
          return right;
        }

        if (buttonsLayout === 'right') {
          return left;
        }

        return {};

      case 'next':
        if (buttonsLayout === 'left') {
          return {};
        }

        return left;

      default:
        return {};
    }
  };


export const getWizardStep = (steps: IWizardStepProps[], current: number, type: 'back' | 'next' | 'reset'): number => {
  switch (type) {
    case 'reset':
      return 0;

    case 'next':
      return steps.findIndex((_, index) => index > current);

    case 'back':
      return findLastIndex(steps, (_, index) => index < current);

    default:
      return steps.findIndex((_, index) => index > current);
  }
};

export const onAddNewItem = (items: IWizardStepProps[]): IWizardStepProps => {
  const count = items.length;
  const id = nanoid();
  const buttonProps: IWizardStepProps = {
    id: id,
    name: `step${count + 1}`,
    key: id,
    title: `Step ${count + 1}`,
    subTitle: `Sub title ${count + 1}`,
    description: `Description ${count + 1}`,
    nextButtonText: 'Next',
    backButtonText: 'Back',
    showBackButton: true,
    showDoneButton: true,
    components: [],
    status: undefined,
    hasCustomFooter: false,
    stepFooter: {
      id: `${id}_footer`,
      components: [],
    },
  };
  return buttonProps;
};


export const defaultStyles = (): IStyleValue => {
  return {
    background: { type: 'color', color: '' },
    font: { weight: '400', size: 16, color: '#000', type: DEFAULT_FONT_TYPE },
    dimensions: { width: 'auto', height: 'auto', minHeight: '0px', maxHeight: 'auto', minWidth: '0px', maxWidth: 'auto' },
    border: {
      radiusType: 'all',
      borderType: 'all',
      border: {
        all: {
          width: '1px',
          style: 'none',
          color: '#d9d9d9',
        },
      },
      radius: { all: 8 },
    },
    stylingBox: "{\"marginBottom\":\"5\",\"paddingBottom\":\"16\",\"paddingTop\":\"16\",\"paddingLeft\":\"16\",\"paddingRight\":\"16\"}",
  };
};
