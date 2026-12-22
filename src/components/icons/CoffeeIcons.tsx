import type { SVGProps } from 'react';

export interface CoffeeIconProps extends SVGProps<SVGSVGElement> {
  size?: number;
  className?: string;
}

function iconProps(size = 20, className?: string, rest?: SVGProps<SVGSVGElement>): SVGProps<SVGSVGElement> {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    className,
    ...rest,
  };
}

export function HotV60Icon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <path d="M9.5 3.2c0 1-1 1.4-1 2.4" />
      <path d="M14.5 3.2c0 1-1 1.4-1 2.4" />
      <path d="M4.5 8h15l-5.2 8h-4.6L4.5 8Z" />
      <path d="M8.5 16h7" />
      <path d="M7 19.5h10" />
    </svg>
  );
}

export function IcedV60Icon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <path d="M5 4.5h14l-4.5 6.5h-5L5 4.5Z" />
      <path d="M7.5 11.5h9l1.2 8.5H6.3l1.2-8.5Z" />
      <rect x="9.2" y="14.2" width="3.2" height="3.2" rx="0.5" transform="rotate(-12 10.8 15.8)" />
      <rect x="12.5" y="14.6" width="3" height="3" rx="0.5" transform="rotate(14 14 16.1)" />
    </svg>
  );
}

export function EspressoIcon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <path d="M4 7.5h10.5v3.5a5.25 5.25 0 0 1-10.5 0V7.5Z" />
      <path d="M14.5 9h5.5a1 1 0 0 1 0 2h-5.5" />
      <path d="M7.5 16v3" />
      <path d="M11 16v3" />
    </svg>
  );
}

export function MixGlassIcon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <path d="M6.5 4h11l-1.5 16H8L6.5 4Z" />
      <path d="M7.2 10h9.6" />
      <path d="M7.6 15h8.8" />
    </svg>
  );
}

export function DoseIcon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <ellipse cx="12" cy="12" rx="6" ry="8.5" transform="rotate(-25 12 12)" />
      <path d="M8.8 5.2c2.8 2.8 3.6 10.8 6.4 13.6" />
    </svg>
  );
}

export function RatioIcon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <path d="M12 4.5v15" />
      <path d="M8.5 19.5h7" />
      <path d="M5 8h14" />
      <path d="M5 8l-2 5h4L5 8Z" />
      <path d="M19 8l-2 5h4l-2-5Z" />
    </svg>
  );
}

export function TempIcon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <path d="M14 14.76V5a2 2 0 1 0-4 0v9.76a4 4 0 1 0 4 0Z" />
      <path d="M12 10.5v5.5" />
      <path d="M16.5 6.5h2" />
      <path d="M16.5 10h1.5" />
    </svg>
  );
}

export function GrindIcon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="2.75" />
      <path d="M12 4v2.5" />
      <path d="M12 17.5V20" />
      <path d="M4 12h2.5" />
      <path d="M17.5 12H20" />
      <path d="M14 10l3.5-3.5" />
    </svg>
  );
}

export function IceIcon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <path d="M12 3.5L19 7.5v9l-7 4-7-4v-9l7-4Z" />
      <path d="M12 12v8.5" />
      <path d="M12 12l7-4.5" />
      <path d="M12 12L5 7.5" />
    </svg>
  );
}

export function WaterDropIcon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <path d="M12 3.5c3.6 4.8 5.8 7.9 5.8 10.7a5.8 5.8 0 1 1-11.6 0c0-2.8 2.2-5.9 5.8-10.7Z" />
      <path d="M9.5 15a2.5 2.5 0 0 0 2.5 2.5" />
    </svg>
  );
}

export function ScienceIcon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <path d="M9 3.5h6" />
      <path d="M10.2 3.5v5.2l-4.8 9.2A1.8 1.8 0 0 0 7 20.5h10a1.8 1.8 0 0 0 1.6-2.6l-4.8-9.2V3.5" />
      <path d="M7.2 15.5h9.6" />
    </svg>
  );
}

export function GearIcon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
  );
}

export function BackIcon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <path d="M15 5l-7 7 7 7" />
    </svg>
  );
}

export function CloseIcon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <path d="M6 6l12 12" />
      <path d="M18 6L6 18" />
    </svg>
  );
}

export function SoundOnIcon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <path d="M11 5L6 9H3v6h3l5 4V5Z" />
      <path d="M15.5 8.8a4.5 4.5 0 0 1 0 6.4" />
      <path d="M18.5 6.5a8 8 0 0 1 0 11" />
    </svg>
  );
}

export function SoundOffIcon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <path d="M11 5L6 9H3v6h3l5 4V5Z" />
      <path d="M16 9.5l5 5" />
      <path d="M21 9.5l-5 5" />
    </svg>
  );
}

export function ResetIcon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9" />
      <path d="M4.5 4.5V9H9" />
    </svg>
  );
}

export function CheckIcon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export function WarningIcon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <path d="M12 3.8L3 19.2h18L12 3.8Z" />
      <path d="M12 10v4" />
      <circle cx="12" cy="16.8" r="0.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function ChevronRightIcon({ size, className, ...rest }: CoffeeIconProps) {
  return (
    <svg {...iconProps(size, className, rest)}>
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}
