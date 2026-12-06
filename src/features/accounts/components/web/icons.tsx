import React from 'react';
import type { ReactNode } from 'react';
import { Circle, Path, Rect, Svg } from 'react-native-svg';

export interface AccountIconProps {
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

function StrokePath({ d, color, fill = 'none' }: { d: string; color: string; fill?: string }) {
  return (
    <Path
      d={d}
      fill={fill}
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

export function WalletIcon({ size, color }: AccountIconProps) {
  return (
    <GlyphIcon size={size}>
      <Rect
        x={3}
        y={6}
        width={18}
        height={13}
        rx={2.5}
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <StrokePath d="M3 10h18" color={color} />
      <StrokePath d="M7 15h4" color={color} />
    </GlyphIcon>
  );
}

export function BankIcon({ size, color }: AccountIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath d="M3 10h18L12 4 3 10z" color={color} />
      <StrokePath d="M5 10v8M10 10v8M14 10v8M19 10v8" color={color} />
      <StrokePath d="M3 18h18M2 21h20" color={color} />
    </GlyphIcon>
  );
}

export function UserIcon({ size, color }: AccountIconProps) {
  return (
    <GlyphIcon size={size}>
      <Circle
        cx={12}
        cy={8}
        r={4}
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <StrokePath d="M4 20c0-3.8 3.6-6 8-6s8 2.2 8 6" color={color} />
    </GlyphIcon>
  );
}

export function BuildingIcon({ size, color }: AccountIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath d="M4 21V5l8-2v18" color={color} />
      <StrokePath d="M12 9h8v12" color={color} />
      <StrokePath d="M8 9h1M8 13h1M8 17h1M16 13h1M16 17h1" color={color} />
    </GlyphIcon>
  );
}

export function EditIcon({ size, color }: AccountIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath d="M12 20h9" color={color} />
      <StrokePath
        d="M16.5 3.5a2.12 2.12 0 113 3L7 19l-4 1 1-4L16.5 3.5z"
        color={color}
      />
    </GlyphIcon>
  );
}

export function TrashIcon({ size, color }: AccountIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath d="M3 6h18" color={color} />
      <StrokePath d="M8 6V4h8v2" color={color} />
      <StrokePath d="M6 6l1 14h10l1-14" color={color} />
      <StrokePath d="M10 11v5M14 11v5" color={color} />
    </GlyphIcon>
  );
}

export function CloseIcon({ size, color }: AccountIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath d="M18 6L6 18M6 6l12 12" color={color} />
    </GlyphIcon>
  );
}

export function CheckIcon({ size, color }: AccountIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath d="M5 13l4 4L19 7" color={color} />
    </GlyphIcon>
  );
}

export function ChevronDownIcon({ size, color }: AccountIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath d="M6 9l6 6 6-6" color={color} />
    </GlyphIcon>
  );
}

export function AlertTriangleIcon({ size, color }: AccountIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath
        d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
        color={color}
      />
      <StrokePath d="M12 9v4" color={color} />
      <StrokePath d="M12 17h.01" color={color} />
    </GlyphIcon>
  );
}

export function FilterIcon({ size, color }: AccountIconProps) {
  return (
    <GlyphIcon size={size}>
      <StrokePath d="M4 5h16l-6 7v6l-4 2v-8L4 5z" color={color} />
    </GlyphIcon>
  );
}
