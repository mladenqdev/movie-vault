"use client";

import Icon, { IconProps } from "../Icon";

interface StarIconProps extends IconProps {
  filled?: boolean;
}

export default function StarIcon({ filled, ...props }: StarIconProps) {
  return (
    <Icon
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke={filled ? "none" : "currentColor"}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path
        d="M12 2l3.09 6.26L22 9.27l-5 
          4.87 1.18 6.88L12 17.77 5.82 
          21l1.18-6.88-5-4.87 6.91-1.01 
          L12 2z"
      />
    </Icon>
  );
}
