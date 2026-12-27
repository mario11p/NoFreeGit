import { Activity, Boxes, Blocks, Cloud, Container, Cpu, Database, Network, Workflow } from 'lucide-react';

const ICONS = { Activity, Boxes, Blocks, Cloud, Container, Cpu, Database, Network, Workflow };

export function SiteIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name as keyof typeof ICONS] || Boxes;
  return <Icon className={className} />;
}
