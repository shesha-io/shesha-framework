import { Fragment } from 'react';
import { IToolboxComponent } from '@/interfaces';
import { FormMarkup, IConfigurableFormComponent } from '@/providers/form/models';
import { BorderLeftOutlined } from '@ant-design/icons';
import settingsFormJson from './settingsForm.json';

import _ from 'lodash';
import { useForm, useFormData } from '@/providers';
import { Alert } from 'antd';
import { migrateCustomFunctions, migratePropertyName } from '@/designer-components/_common-migrations/migrateSettings';
import { useConfigurableFormSectionsOrUndefined } from '@/providers/form/sections';
import { isDefined, isNullOrWhiteSpace } from '@/utils/nullables';

type ISectionProps = IConfigurableFormComponent;

const settingsForm = settingsFormJson as FormMarkup;

const SectionComponent: IToolboxComponent<ISectionProps> = {
  themeGroup: 'layout',
  type: 'section',
  isInput: false,
  name: 'Section',
  icon: <BorderLeftOutlined />,
  isOutput: true,
  Factory: ({ model }) => {
    const { formMode } = useForm();
    const sections = useConfigurableFormSectionsOrUndefined() ?? {};
    const { data: formData } = useFormData();

    if (formMode === 'designer') {
      return <Alert title={model.propertyName} />;
    }

    const section = !isNullOrWhiteSpace(model.propertyName)
      ? sections[model.propertyName]
      : undefined;

    if (isDefined(section)) {
      return <Fragment>{section(formData)}</Fragment>;
    }

    return null;
  },
  settingsFormMarkup: settingsForm,

  migrator: (m) => m
    .add<ISectionProps>(0, (prev) => migratePropertyName(migrateCustomFunctions(prev))),
};

export default SectionComponent;
