import { CSSProperties, FC, memo, ReactElement, useCallback } from "react";
import { LogLine } from "./interfaces";
import * as React from "react";
import { TimelineIndicator } from "./timelineIndicator";
import { LogLevel } from "@/providers/processMonitor/interfaces";
import { useStyles } from "./styles";
import { cx } from "antd-style";
import { BugOutlined, CheckCircleOutlined, CloseCircleOutlined, CodeOutlined, FolderOutlined, InfoCircleOutlined, WarningOutlined } from "@ant-design/icons";
import { purple } from '@ant-design/colors';
import { isNonEmptyArray } from "@/utils/array";

import { isDefined, isNotEmpty } from '@/utils/nullables';

// Log line props
export interface LogLineProps {
  log: LogLine;
  index: number;
  style: CSSProperties;
  isExpanded?: boolean;
  onToggleExpand?: ((index: number) => void) | undefined;
  searchMatches?: RegExpMatchArray[] | undefined;
  onClick?: ((log: LogLine, index: number) => void) | undefined;
}

const LogLineComponentRenderer: FC<LogLineProps> = ({
  log,
  index,
  style,
  // isExpanded,
  onToggleExpand,
  searchMatches = [],
  onClick,
}) => {
  const { styles, theme } = useStyles();
  const { level, message: nullableMessage, isTimeline, hasChildren, collapsed, duration, taskName } = log;
  const message = nullableMessage ?? "";

  const getLineStyles = (): string => {
    const baseStyles = [styles.logLine, styles.logLineHover];

    switch (level) {
      case LogLevel.ERROR:
        baseStyles.push(styles.logLineError);
        break;
      case LogLevel.WARNING: {
        baseStyles.push(styles.logLineWarning);
        break;
      }
      case LogLevel.SUCCESS: {
        baseStyles.push(styles.logLineSuccess);
        break;
      }
      case LogLevel.SECTION: {
        baseStyles.push(styles.logLineSection);
        break;
      }
    }

    return cx(...baseStyles);
  };

  const getTextColor = (): string => {
    switch (level) {
      case LogLevel.ERROR: return theme.colorError;
      case LogLevel.WARNING: return theme.colorWarning;
      case LogLevel.SUCCESS: return theme.colorSuccess;
      case LogLevel.SECTION: return theme.colorInfo;
      case LogLevel.COMMAND: return theme.colorPrimary;
      case LogLevel.DEBUG: return purple.primary ?? "";
      default: return theme.colorText;
    }
  };

  const getIcon = (): ReactElement => {
    switch (level) {
      case LogLevel.ERROR: return <CloseCircleOutlined />;
      case LogLevel.WARNING: return <WarningOutlined />;
      case LogLevel.SUCCESS: return <CheckCircleOutlined />;
      case LogLevel.SECTION: return <InfoCircleOutlined />;
      case LogLevel.GROUP: return <FolderOutlined />;
      case LogLevel.COMMAND: return <CodeOutlined />;
      case LogLevel.DEBUG: return <BugOutlined />;
      default: return <InfoCircleOutlined />;
    }
  };

  const renderMessage = (): React.ReactNode => {
    if (!isNonEmptyArray(searchMatches)) {
      return message;
    }

    let lastIndex = 0;
    const segments: React.ReactNode[] = [];

    searchMatches.forEach((match) => {
      if (match.index !== undefined && match.index > lastIndex) {
        segments.push(message.substring(lastIndex, match.index));
      }
      if (match.index !== undefined) {
        const matchStart = match.index;
        segments.push(
          <mark key={matchStart} className={styles.searchHighlight}>
            {message.substring(matchStart, matchStart + match[0].length)}
          </mark>,
        );
        lastIndex = matchStart + match[0].length;
      }
    });

    if (lastIndex < message.length) {
      segments.push(message.substring(lastIndex));
    }

    return segments;
  };

  const handleClick = useCallback(() => {
    if (isDefined(onClick)) {
      onClick(log, index);
    }
  }, [log, index, onClick]);

  const handleToggleExpand = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (isDefined(onToggleExpand)) {
      onToggleExpand(index);
    }
  }, [index, onToggleExpand]);

  const textColor = getTextColor();

  return (
    <div
      style={{
        ...style,
        borderLeft: isTimeline === true ? `3px solid ${textColor}` : 'none',
        paddingLeft: isTimeline === true ? '12px' : '15px',
        cursor: isDefined(onClick) ? 'pointer' : 'default',
      }}
      className={getLineStyles()}
      data-level={level}
      data-index={index}
      onClick={handleClick}
      role="row"
    >
      <div className={styles.logLineContent}>
        {/* Line number */}
        <div className={styles.lineNumber}>
          {String(index + 1).padStart(6, '0')}
        </div>

        {/* Timeline indicator for sections */}
        {isTimeline === true ? ((
          <TimelineIndicator
            level={level}
            isStart={message.includes('Starting:')}
            isEnd={message.includes('Finishing:')}
            duration={duration}
          />
        )) : isTimeline}

        {/* Expand/collapse button for groups */}
        {hasChildren === true ? ((
          <button
            className={styles.expandToggle}
            onClick={handleToggleExpand}
            aria-label={collapsed === true ? 'Expand section' : 'Collapse section'}
            type="button"
          >
            {collapsed === true ? '▶' : '▼'}
          </button>
        )) : hasChildren}

        <div className={styles.logIcon} style={{ color: textColor }}>
          {getIcon()}
        </div>

        {/* Log message */}
        <div className={styles.logMessage} style={{ color: textColor }}>
          {isNotEmpty(taskName) ? ((
            <span className={styles.taskName}>{taskName}: </span>
          )) : taskName}
          <span className="message-text">{renderMessage()}</span>

          {duration !== undefined && (
            <span className={styles.durationBadge}>
              {duration}ms
            </span>
          )}
        </div>

        {/* Timestamp */}
        <div className={styles.logTimestamp}>
          {isDefined(log.timeStamp) ? log.timeStamp.format('HH:mm:ss') : '--:--:--'}
        </div>
      </div>
    </div>
  );
};

export const LogLineComponent = memo(LogLineComponentRenderer);
