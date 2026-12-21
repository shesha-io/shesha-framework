import { TableOutlined } from '@ant-design/icons';
import { componentsFlatStructureToTree, componentsTreeToFlatStructure, upgradeComponents } from '@/providers/form/utils';
import { DEFAULT_FORM_SETTINGS, IConfigurableFormComponent, IToolboxComponent } from '@/interfaces';
import templateJson from './tableTemplate.json';
import { generateNewKey } from './utils';

const TableTemplateComponent: IToolboxComponent = {
  type: 'datatable_template',
  isInput: false,
  name: 'DataTable (Full)',
  isTemplate: true,
  icon: <TableOutlined />,
  Factory: () => {
    return <>test</>;
  },
  build: (designerComponents) => {
    const components: IConfigurableFormComponent[] = generateNewKey(templateJson as IConfigurableFormComponent[]) as IConfigurableFormComponent[];

    const flatStructure = componentsTreeToFlatStructure(designerComponents, components);
    const upgradedFlatStructure = upgradeComponents(designerComponents, DEFAULT_FORM_SETTINGS, flatStructure, true);
    const tree = componentsFlatStructureToTree(designerComponents, upgradedFlatStructure);

    return tree;
  },
};

export default TableTemplateComponent;
