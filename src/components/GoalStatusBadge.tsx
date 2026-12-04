import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  TrendingUp,
} from 'lucide-react';
import type { EstadoMeta } from '../types/volleymind';

interface GoalStatusBadgeProps {
  estado: EstadoMeta;
}

const STATUS_STYLES: Record<
  EstadoMeta,
  { bg: string; text: string; border: string; Icon: React.FC<{ className?: string }> }
> = {
  Pendiente: {
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    border: 'border-slate-200',
    Icon: Clock,
  },
  'En progreso': {
    bg: 'bg-sky-50',
    text: 'text-sky-800',
    border: 'border-sky-200',
    Icon: TrendingUp,
  },
  Lograda: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-800',
    border: 'border-emerald-200',
    Icon: CheckCircle2,
  },
  'Requiere ajuste': {
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    border: 'border-amber-200',
    Icon: AlertTriangle,
  },
};

export const GoalStatusBadge: React.FC<GoalStatusBadgeProps> = ({ estado }) => {
  const style = STATUS_STYLES[estado];
  const Icon = style.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${style.bg} ${style.text} ${style.border}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{estado}</span>
    </span>
  );
};
