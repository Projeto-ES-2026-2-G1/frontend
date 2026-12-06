import React, { type ReactNode } from 'react';
import { Circle, Path, Rect, Svg } from 'react-native-svg';

export interface CategoryIconProps {
  size?: number;
  color: string;
}

function GlyphIcon({
  size = 18,
  children,
}: {
  size?: number;
  children: ReactNode;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {children}
    </Svg>
  );
}

function StrokePath({ d, color }: { d: string; color: string }) {
  return (
    <Path
      d={d}
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

export function TagIcon({ size = 18, color }: CategoryIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath
        d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"
        color={color}
      />
      <Circle cx={7} cy={7} r={1.2} fill={color} />
    </GlyphIcon>
  );
}

export function CheckIcon({ size = 16, color }: CategoryIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath d="M20 6L9 17l-5-5" color={color} />
    </GlyphIcon>
  );
}

export function CloseIcon({ size = 18, color }: CategoryIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath d="M18 6L6 18M6 6l12 12" color={color} />
    </GlyphIcon>
  );
}

export function EditIcon({ size = 16, color }: CategoryIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath d="M12 20h9" color={color} />
      <StrokePath
        d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z"
        color={color}
      />
    </GlyphIcon>
  );
}

export function TrashIcon({ size = 16, color }: CategoryIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath d="M3 6h18" color={color} />
      <StrokePath d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" color={color} />
      <StrokePath d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" color={color} />
      <StrokePath d="M10 11v6M14 11v6" color={color} />
    </GlyphIcon>
  );
}

export function LockIcon({ size = 15, color }: CategoryIconProps) {
  return (
    <GlyphIcon size={size}>
      <Rect
        x={5}
        y={11}
        width={14}
        height={10}
        rx={2}
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <StrokePath d="M8 11V7a4 4 0 0 1 8 0v4" color={color} />
    </GlyphIcon>
  );
}

export function AlertTriangleIcon({ size = 20, color }: CategoryIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath
        d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"
        color={color}
      />
      <StrokePath d="M12 9v4" color={color} />
      <Circle cx={12} cy={17} r={1} fill={color} />
    </GlyphIcon>
  );
}

export function SlidersIcon({ size = 18, color }: CategoryIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath d="M4 7h10M18 7h2M4 17h2M10 17h10" color={color} />
      <Circle cx={16} cy={7} r={2} stroke={color} strokeWidth={1.8} />
      <Circle cx={8} cy={17} r={2} stroke={color} strokeWidth={1.8} />
    </GlyphIcon>
  );
}

export function EyeIcon({ size = 15, color }: CategoryIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath
        d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"
        color={color}
      />
      <Circle cx={12} cy={12} r={3} stroke={color} strokeWidth={1.8} />
    </GlyphIcon>
  );
}

export function EyeOffIcon({ size = 15, color }: CategoryIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath
        d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a21.77 21.77 0 0 1 5.06-5.94"
        color={color}
      />
      <StrokePath
        d="M9.9 4.24A10.94 10.94 0 0 1 12 5c7 0 11 7 11 7a21.8 21.8 0 0 1-3.17 4.49"
        color={color}
      />
      <StrokePath d="M1 1l22 22" color={color} />
    </GlyphIcon>
  );
}

export function BuildingIcon({ size = 16, color }: CategoryIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath d="M4 21V5l8-2v18" color={color} />
      <StrokePath d="M12 9h8v12" color={color} />
      <StrokePath d="M8 9h1M8 13h1M8 17h1M16 13h1M16 17h1" color={color} />
    </GlyphIcon>
  );
}

export function UserIcon({ size = 16, color }: CategoryIconProps) {
  return (
    <GlyphIcon size={size}>
      <Circle cx={12} cy={8} r={4} stroke={color} strokeWidth={1.8} />
      <StrokePath d="M4 21c0-4 4-6 8-6s8 2 8 6" color={color} />
    </GlyphIcon>
  );
}

export function ChevronDownIcon({ size = 16, color }: CategoryIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath d="M6 9l6 6 6-6" color={color} />
    </GlyphIcon>
  );
}

export function ArrowDownIcon({ size = 16, color }: CategoryIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath d="M12 5v14M7 14l5 5 5-5" color={color} />
    </GlyphIcon>
  );
}

export function ArrowUpIcon({ size = 16, color }: CategoryIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath d="M12 19V5M7 10l5-5 5 5" color={color} />
    </GlyphIcon>
  );
}
