import { DownOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Dropdown, Empty, theme } from 'antd';
import { FC, useMemo } from 'react';
import * as React from 'react';
import { buildCreateNewMenu, MenuItemType } from '@/configuration-studio/menu-utils';
import { useConfigurationStudio } from '@/configuration-studio/cs/contexts';
import { useCsSubscription } from '@/configuration-studio/cs/hooks';

;

const { useToken } = theme;

export const NewButton: FC = () => {
  const cs = useConfigurationStudio();
  const node = cs.treeSelectedNode;
  useCsSubscription('tree');

  const menuItems = useMemo<MenuItemType[]>(() => {
    return buildCreateNewMenu({ configurationStudio: cs, node: node });
  }, [cs, node]);
  const { token } = useToken();
  const contentStyle: React.CSSProperties = {
    backgroundColor: token.colorBgElevated,
    borderRadius: token.borderRadiusLG,
    boxShadow: token.boxShadowSecondary,
  };

  return (
    <Dropdown
      menu={{ items: menuItems }}
      popupRender={(menu) => (
        menuItems.length > 0
          ? Boolean(menu)
          : (
            <div style={contentStyle}>
              <div style={{ padding: "10px" }}>
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Please select tree node" />
              </div>
            </div>
          )
      )}
    >
      {/* Icon is left-aligned against the label rather than centred with it (issue #4783). */}
      <Button size="small" icon={<PlusOutlined />} iconPlacement="start">
        Create New
        <DownOutlined style={{ marginInlineStart: 6, fontSize: 10 }} />
      </Button>
    </Dropdown>
  );
};
