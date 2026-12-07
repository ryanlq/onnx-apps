import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ActionButtonVariant = "primary" | "secondary";

export interface ActionButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  variant?: ActionButtonVariant;
  children?: ReactNode;
}

/** 头部操作按钮，样式与原 app-header-btn primary/secondary 一致 */
export function ActionButton({
  variant = "primary",
  className,
  children,
  ...rest
}: ActionButtonProps) {
  return (
    <button
      className={`ui-btn ui-btn-${variant} ${className ?? ""}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}
