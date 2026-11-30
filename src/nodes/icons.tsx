import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Code2,
  Film,
  Flag,
  Globe,
  Heart,
  HelpCircle,
  Lightbulb,
  type LucideIcon,
  Music,
  Rocket,
  Star,
  Target,
  Users,
} from 'lucide-react';
import type { NodeIcon } from '@/types/domain';

export const NODE_ICON_COMPONENTS: Record<Exclude<NodeIcon, 'none'>, LucideIcon> = {
  lightbulb: Lightbulb,
  target: Target,
  flag: Flag,
  star: Star,
  rocket: Rocket,
  book: BookOpen,
  code: Code2,
  users: Users,
  heart: Heart,
  alert: AlertTriangle,
  question: HelpCircle,
  calendar: Calendar,
  music: Music,
  film: Film,
  globe: Globe,
};

export function NodeIconGlyph({
  icon,
  size = 15,
  className,
}: {
  icon: NodeIcon;
  size?: number;
  className?: string;
}) {
  if (icon === 'none') return null;
  const Icon = NODE_ICON_COMPONENTS[icon];
  return <Icon size={size} className={className} aria-hidden />;
}
