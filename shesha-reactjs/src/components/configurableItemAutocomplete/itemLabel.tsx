import { FC } from "react";
import { HelpTextPopover } from "../helpTextPopover";
import { Typography } from "antd";
import { isNullOrWhiteSpace } from "@/utils";

interface IConfigurationItemProps {
  name: string;
  label?: string | undefined;
  description?: string | undefined;
}

export const ItemLabel: FC<IConfigurationItemProps> = ({ name, description, label }) => {
  const displayLabel = !isNullOrWhiteSpace(label) && label !== name
    ? label
    : null;
  return (
    <div>
      <HelpTextPopover content={description}>
        <span>{name}</span>
      </HelpTextPopover>
      {!isNullOrWhiteSpace(displayLabel) && (
        <><br /><Typography.Text type="secondary" ellipsis={true}>{displayLabel}</Typography.Text></>
      )}
    </div>
  );
};
