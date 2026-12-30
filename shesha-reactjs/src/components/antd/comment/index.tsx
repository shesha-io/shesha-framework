import classNames from 'classnames';
import { ConfigProvider } from 'antd';
import * as React from 'react';

import { isDefined } from '@/utils/nullables';

const { ConfigContext } = ConfigProvider;

const getReactNodeKey = (node: React.ReactNode): React.Key => {
  if (React.isValidElement(node))
    return node.key ?? '';
  return typeof node === 'string' || typeof node === 'number' ? node : '';
};

interface CommentProps {
  /** List of action items rendered below the comment content */
  actions?: React.ReactNode[];
  /** The element to display as the comment author. */
  author?: React.ReactNode;
  /** The element to display as the comment avatar - generally an antd Avatar */
  avatar?: React.ReactNode;
  /** ClassName of comment */
  className?: string;
  /** The main content of the comment */
  content: React.ReactNode;
  /** Nested comments should be provided as children of the Comment */
  children?: React.ReactNode;
  /** Comment prefix defaults to '.ant-comment' */
  prefixCls?: string;
  /** Additional style for the comment */
  style?: React.CSSProperties;
  /** A datetime element containing the time to be displayed */
  datetime?: React.ReactNode;
}

const Comment: React.FC<CommentProps> = ({
  actions,
  author,
  avatar,
  children,
  className,
  content,
  prefixCls: customizePrefixCls,
  datetime,
  ...otherProps
}) => {
  const { getPrefixCls, direction } = React.useContext(ConfigContext);

  const renderNested = (prefixCls: string, nestedChildren: React.ReactNode): React.ReactNode => (
    <div className={classNames(`${prefixCls}-nested`)}>{nestedChildren}</div>
  );

  const prefixCls = getPrefixCls('comment', customizePrefixCls);
  // const [wrapSSR, hashId] = useStyle(prefixCls);

  const avatarDom = isDefined(avatar) ? (
    <div className={`${prefixCls}-avatar`}>
      {typeof avatar === 'string' ? <img src={avatar} alt="comment-avatar" /> : avatar}
    </div>
  ) : null;

  const actionDom =
    isDefined(actions) && actions.length ? (
      <ul className={`${prefixCls}-actions`}>
        {React.Children.toArray(actions).map((action) => (
          <li key={getReactNodeKey(action)}>{action}</li>
        ))}
      </ul>
    ) : null;

  const authorContent = (isDefined(author) || isDefined(datetime)) ? ((
    <div className={`${prefixCls}-content-author`}>
      {isDefined(author) && <span className={`${prefixCls}-content-author-name`}>{author}</span>}
      {isDefined(datetime) && <span className={`${prefixCls}-content-author-time`}>{datetime}</span>}
    </div>
  )) : (isDefined(author) ? author : datetime);

  const contentDom = (
    <div className={`${prefixCls}-content`}>
      {authorContent}
      <div className={`${prefixCls}-content-detail`}>{content}</div>
      {actionDom}
    </div>
  );

  const cls = classNames(
    prefixCls,
    {
      [`${prefixCls}-rtl`]: direction === 'rtl',
    },
    className,
  );

  return (
    <div {...otherProps} className={cls}>
      <div className={`${prefixCls}-inner`}>
        {avatarDom}
        {contentDom}
      </div>
      {isDefined(children) ? renderNested(prefixCls, children) : null}
    </div>
  );
};

export default Comment;
