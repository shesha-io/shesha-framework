import { Typography } from "antd";
import { Fragment, ReactNode } from "react";
import { TreeNode } from "./models";
import { isNullOrWhiteSpace } from "../utils/nullables";

const { Text } = Typography;

const replaceWithHighLight = (str: string, searchStr: string, replacement: (value: string) => ReactNode): ReactNode[] => {
  if (!str || !searchStr)
    return [];
  const searchStrLen = searchStr.length;
  if (searchStrLen === 0)
    return [];

  const strLower = str.toLowerCase();
  const searchStrLower = searchStr.toLowerCase();

  let matchPos = -1;
  let startIndex = 0;
  const result: ReactNode[] = [];

  // Parts are keyed by their offset in the source string, so keys stay stable
  // for a given title regardless of list position.
  while ((matchPos = strLower.indexOf(searchStrLower, startIndex)) > -1) {
    if (matchPos > 0)
      result.push(<Fragment key={`text-${startIndex}`}>{str.substring(startIndex, matchPos)}</Fragment>);

    const occ = str.substring(matchPos, matchPos + searchStrLen);
    const newContent = replacement(occ);
    result.push(<Fragment key={`match-${matchPos}`}>{newContent}</Fragment>);

    startIndex = matchPos + searchStrLen;
  }
  if (startIndex < str.length)
    result.push(<Fragment key={`text-${startIndex}`}>{str.substring(startIndex)}</Fragment>);

  return result;
};

export const getTitleWithHighlight = (node: TreeNode, searchString?: string): ReactNode | undefined => {
  const strTitle = node.name;
  if (isNullOrWhiteSpace(searchString) || isNullOrWhiteSpace(strTitle))
    return undefined;

  const index = strTitle.toLowerCase().indexOf(searchString.toLowerCase());
  if (index <= -1)
    return undefined;

  const parts = replaceWithHighLight(strTitle, searchString, (str) => (<Text type="success">{str}</Text>));
  return <>{parts}</>;
};
