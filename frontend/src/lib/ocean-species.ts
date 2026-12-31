export function oceanSpecies(note:{kind:string;is_project_summary?:boolean}){
  if(note.is_project_summary)return 'coral';
  return note.kind==='skill'?'jellyfish':'plankton';
}

export type OceanSpecies=ReturnType<typeof oceanSpecies>;

export const oceanSpeciesInfo={
  plankton:{name:'Plankton',color:'#57eaca'},
  coral:{name:'Karang laut dalam',color:'#87e1cf',
    body:'M47 75 Q46 65 45 57 Q36 53 32 44 L28 36 Q25 30 29 28 Q32 27 35 33 Q38 42 44 46 Q43 37 45 31 L46 22 Q47 18 50 19 Q53 20 52 25 L51 34 Q50 40 52 50 Q56 43 61 39 L63 30 Q64 26 68 27 Q71 28 69 33 L67 41 Q66 46 62 48 Q57 51 54 61 L54 68 Q62 61 66 59 L71 51 Q73 48 76 50 Q78 52 75 57 L72 63 Q66 70 57 75 Q62 77 63 81 Q49 85 38 81 Q39 77 47 75 Z M34 46 Q25 45 22 40 Q20 36 23 35 Q25 35 27 39 Q30 42 34 41 Z',
    tips:[[49,22],[29,30],[67,30],[74,52],[23,37]]},
  jellyfish:{name:'Ubur-ubur',color:'#8dcfff',
    body:'M22 47 C23 30 35 20 50 20 C65 20 77 30 78 47 Q65 58 50 52 Q36 58 22 47 Z',
    detail:'M24 47 Q36 55 50 50 Q65 55 76 47 M36 55 C29 64 42 69 33 76 M50 54 C58 64 43 72 48 82 M64 55 C72 63 56 70 63 77'},
} as const;
