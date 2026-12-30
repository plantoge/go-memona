import type { Note } from './types';
export interface Branch { key:string; name:string; tone:string; archive:boolean; id:number; notes:Leaf[] }
export interface Leaf { item:Note; group:Branch }
export interface Point { x:number; y:number }
export interface Dot extends Point { note:Leaf; sign?:number; space?:number }
export interface Layout {
  w:number; h:number; source:Point; compact:boolean; short:boolean;
  branches:{group:Branch;title:Point;hub:Point;leaves:Dot[];sign:number;lower:boolean}[];
  roots:Dot[]; shoots:Dot[]; archiveTitle:Point;
}
export function rootLayout(w:number,h:number,groups:Branch[],selected:Leaf|undefined,stem:number):Layout;
export function paintRoots(layout:Layout,focus?:Branch,selected?:Leaf,flat?:boolean):{
  canvas:HTMLCanvasElement; scale:number;
  nodes:{p:Point;r:number;tone:string}[];
  paths:{curve:number[];tone:string;group:Branch;note?:Leaf}[];
};
