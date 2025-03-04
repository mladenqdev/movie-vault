"use client";

import Icon, { IconProps } from "../Icon";

export default function Loader(props: IconProps) {
  return (
    <Icon
      width={props.width ?? 24}
      height={props.height ?? 24}
      className={`animate-spin ${props.className ?? ""}`}
      fill="none"
      viewBox="0 0 24 24"
      {...props}
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 
           0 12h4z"
      />
    </Icon>
  );
}
