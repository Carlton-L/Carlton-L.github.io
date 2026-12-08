import React from 'react';
import { Users, Cpu, DollarSign, Leaf, Landmark, Gavel, Scale } from 'lucide-react';
import type { STEEPCategory } from '../types';

const STEEP_ICON_MAP: Record<STEEPCategory, React.ComponentType<{ style?: React.CSSProperties }>> = {
  social: Users,
  technological: Cpu,
  economic: DollarSign,
  environmental: Leaf,
  political: Landmark,
  legal: Gavel,
  ethical: Scale,
};

interface SteepIconProps {
  category: STEEPCategory;
  size?: number;
  style?: React.CSSProperties;
}

/** Renders the Lucide icon for a STEEPLE category. */
export function SteepIcon({ category, size = 14, style }: SteepIconProps) {
  const IconComponent = STEEP_ICON_MAP[category];
  return <IconComponent style={{ width: size, height: size, flexShrink: 0, ...style }} />;
}
