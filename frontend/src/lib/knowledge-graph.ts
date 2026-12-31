import type { GraphData, GraphNode } from './types';

export interface KnowledgeNode extends GraphNode { x: number; y: number; radius: number; degree: number }
export const KNOWLEDGE_LIMIT = 500;
// Twist a family of wavy streams around the same submerged eddy.
export function stream(x:number, lane:number) {
  const y = .46*x + 34*Math.sin(x*.011 + lane) + lane*(110+52*Math.cos(x*.008+lane));
  const dx=x-70, dy=y-32;
  const turn=3.8*Math.exp(-(dx*dx+dy*dy*1.9)/27000);
  return {x:70+dx*Math.cos(turn)-dy*Math.sin(turn), y:32+dy*Math.cos(turn)+dx*Math.sin(turn)};
}
// Deterministic deep-current placement shared by the 3D view and SVG fallback.
export function knowledgeLayout(data: GraphData) {
  const degree = new Map<string, number>();
  for (const edge of data.edges) { degree.set(edge.from, (degree.get(edge.from) || 0) + 1); degree.set(edge.to, (degree.get(edge.to) || 0) + 1); }
  const ordered = [...data.nodes].sort((a, b) => Number(!!b.is_project_summary) - Number(!!a.is_project_summary) || (degree.get(b.id) || 0) - (degree.get(a.id) || 0) || a.id.localeCompare(b.id));
  const count = Math.max(1, Math.min(KNOWLEDGE_LIMIT, ordered.length));
  const nodes: KnowledgeNode[] = ordered.slice(0, KNOWLEDGE_LIMIT).map((n, i) => {
    const offset=((i*.618033989+.5)%1-.5)*1040;
    const lane=Math.sin(i*2.17)*(.1+.94*((i*.41421)%1));
    const p=count===1?{x:0,y:0}:stream(offset, lane);
    const x=600+p.x, y=400-p.y;
    return { ...n, x: Math.max(65, Math.min(1135, x)), y: Math.max(65, Math.min(735, y)), degree: degree.get(n.id) || 0, radius: n.is_project_summary ? 20 : 10 + Math.min(7, Math.sqrt(degree.get(n.id) || 0) * 2) };
  });
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const edges = data.edges.filter(e => index.has(e.from) && index.has(e.to)).sort((a, b) => `${a.from}:${a.to}:${a.type}`.localeCompare(`${b.from}:${b.to}:${b.type}`));
  return { nodes, edges, limited: data.nodes.length > KNOWLEDGE_LIMIT || data.truncated };
}

export function knowledgeEdge(from: KnowledgeNode, to: KnowledgeNode, type: string): string {
  if (from.id === to.id) return `M ${from.x} ${from.y - from.radius} C ${from.x + 65} ${from.y - 85}, ${from.x - 65} ${from.y - 85}, ${from.x - 5} ${from.y - from.radius}`;
  const dx = to.x - from.x, dy = to.y - from.y, d = Math.max(1, Math.hypot(dx, dy));
  const bend = type === 'supersedes' ? 24 : 10;
  return `M ${from.x + dx / d * (from.radius + 3)} ${from.y + dy / d * (from.radius + 3)} Q ${(from.x + to.x) / 2 - dy / d * bend} ${(from.y + to.y) / 2 + dx / d * bend} ${to.x - dx / d * (to.radius + 9)} ${to.y - dy / d * (to.radius + 9)}`;
}
