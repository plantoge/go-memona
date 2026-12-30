declare global {
  interface Window {
    Phaser?: unknown;
    Motion?: {animate:(target:HTMLElement,values:{opacity:number[]},options:{duration:number})=>unknown};
  }
}
function script(src:string) {
  return new Promise<void>((resolve,reject)=>{
    const tag=document.createElement('script');
    tag.src=src;
    tag.onload=()=>resolve();
    tag.onerror=reject;
    document.head.append(tag);
  });
}
let pending:Promise<void[]>|undefined;
export function loadRoots() {
  return pending ??= Promise.all([script('/assets/roots-4.3.0.js'),script('/assets/motion-12.23.24.js')])
    .catch(error=>{pending=undefined;throw error;});
}
