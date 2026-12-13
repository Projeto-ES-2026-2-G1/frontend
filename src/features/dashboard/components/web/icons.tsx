import React from 'react';
import type { ReactNode } from 'react';
import { Circle, Path, Rect, Svg } from 'react-native-svg';

export interface DashboardIconProps {
  size?: number;
  color: string;
}

interface GlyphDashboardIconProps extends DashboardIconProps {
  children: ReactNode;
}

/**
 * Base comum dos ícones: viewBox 24x24, preenchimento vazio e traço
 * arredondado de 1.8px (equivale ao `.svg.icone` do site).
 */
function GlyphIcon({ size = 20, color, children }: GlyphDashboardIconProps) {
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

function StrokeRect({
  x,
  y,
  width,
  height,
  color,
  rx = 0,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  rx?: number;
}) {
  return (
    <Rect
      x={x}
      y={y}
      width={width}
      height={height}
      rx={rx}
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/** Início. */
export function HomeIcon({ size, color }: DashboardIconProps) {
  return (
    <GlyphIcon size={size} color={color}>
      <StrokePath d="M3 11l9-8 9 8" color={color} />
      <StrokePath d="M5 10v10h5v-6h4v6h5V10" color={color} />
    </GlyphIcon>
  );
}

/** Fluxo de caixa. */
export function CashFlowIcon({ size, color }: DashboardIconProps) {
  return (
    <GlyphIcon size={size} color={color}>
      <StrokePath d="M3 17l6-6 4 4 8-8" color={color} />
      <StrokePath d="M15 7h6v6" color={color} />
    </GlyphIcon>
  );
}

/** Empresas. */
export function CompanyIcon({ size, color }: DashboardIconProps) {
  return (
    <GlyphIcon size={size} color={color}>
      <StrokePath d="M4 21V5l8-2v18" color={color} />
      <StrokePath d="M12 9h8v12" color={color} />
      <StrokePath d="M8 9h1M8 13h1M8 17h1M16 13h1M16 17h1" color={color} />
    </GlyphIcon>
  );
}

/** Contas. */
export function AccountsIcon({ size, color }: DashboardIconProps) {
  return (
    <GlyphIcon size={size} color={color}>
      <StrokeRect x={3} y={6} width={18} height={13} rx={2} color={color} />
      <StrokePath d="M3 10h18" color={color} />
      <StrokePath d="M7 15h3" color={color} />
    </GlyphIcon>
  );
}

/** Categorias. */
export function CategoriesIcon({ size, color }: DashboardIconProps) {
  return (
    <GlyphIcon size={size} color={color}>
      <StrokePath
        d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"
        color={color}
      />
      <Circle cx={7} cy={7} r={1.2} fill={color} />
    </GlyphIcon>
  );
}

/** Botão "Nova movimentação" e atalho "Nova receita". */
export function PlusIcon({ size, color }: DashboardIconProps) {
  return (
    <GlyphIcon size={size} color={color}>
      <StrokePath d="M12 5v14M5 12h14" color={color} />
    </GlyphIcon>
  );
}

/** Atalho "Nova despesa". */
export function MinusIcon({ size, color }: DashboardIconProps) {
  return (
    <GlyphIcon size={size} color={color}>
      <StrokePath d="M5 12h14" color={color} />
    </GlyphIcon>
  );
}
