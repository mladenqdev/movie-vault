"use client";

import React from "react";

export interface IconProps extends React.SVGAttributes<SVGElement> {
  width?: number;
  height?: number;
  fill?: string;
}

export default function Icon({
  width = 24,
  height = 24,
  fill = "currentColor",
  children,
  ...props
}: IconProps) {
  return (
    <svg width={width} height={height} fill={fill} {...props}>
      {children}
    </svg>
  );
}
