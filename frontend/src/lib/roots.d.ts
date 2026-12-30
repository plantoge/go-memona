import type { Note } from './types';
export interface Branch { key:string; name:string; tone:string; archive:boolean; id:number; notes:Leaf[] }
export interface Leaf { item:Note; group:Branch }
interface Point { x:number; y:number }
interface Dot extends Point { note:Leaf; sign?:number; space?:number }
interface Layout {
  branches:{group:Branch;title:Point;hub:Point;leaves:Dot[]}[];
  roots:Dot[]; shoots:Dot[]; archiveTitle:Point;
}
export interface Scene {
  playing:boolean; elapsed:number; speed:number; trails:boolean;
  show(layout:Layout,focus:Branch|undefined,selected:Leaf|undefined):void;
  refresh():void;
}
export function rootLayout(w:number,h:number,groups:Branch[],selected:Leaf|undefined,stem:number):Layout;
export function createRoots(phaser:unknown,host:HTMLElement,ready:(scene:Scene)=>void,onFrame:(t:number)=>void):{destroy(remove:boolean):void;loop:{wake():void}};
