import type { ReactNode } from "react";

export interface EmptyStateProps {
  icon?: ReactNode;
  title?: string;
  subtext?: string;
  children?: ReactNode;
}

/** 空状态占位（无输入时的引导区） */
export function EmptyState({
  icon,
  title,
  subtext,
  children,
}: EmptyStateProps) {
  return (
    <div className="ui-empty-state">
      {icon && <div className="ui-empty-state-icon">{icon}</div>}
      {title && <div className="ui-empty-state-title">{title}</div>}
      {subtext && <div className="ui-empty-state-subtext">{subtext}</div>}
      {children}
    </div>
  );
}
