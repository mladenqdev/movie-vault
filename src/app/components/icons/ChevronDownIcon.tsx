"use client";

import Icon, { IconProps } from "../Icon";

export default function ChevronDownIcon(props: IconProps) {
  return (
    <Icon
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
      width={props.width || 24}
      height={props.height || 24}
      {...props}
    >
      <polyline points="6 9 12 15 18 9" />
    </Icon>
  );
}
