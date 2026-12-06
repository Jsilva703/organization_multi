import {parseDiet} from './meals.mjs';
import {readLocalPdf,textRows} from './local-pdf.mjs';
export const textLines=items=>textRows(items).map(row=>row.text);

export async function readMealPdf(file,options={}){
 const pages=await readLocalPdf(file,options);
 const parsed=parseDiet(pages.map(p=>p.rows.map(row=>row.text)));
 if(!parsed.meals.length)throw new Error('Encontrei texto, mas não reconheci os títulos das refeições. Você pode cadastrá-las manualmente.');
 const visibleNotes=parsed.notes.length+parsed.meals.reduce((n,m)=>n+m.notes.length,0);
 if(parsed.meals.length>120||parsed.notes.length>100||parsed.meals.some(m=>m.ingredients.length>80||m.notes.length>30||m.notes.some(n=>n.text.length>16000))||parsed.notes.some(n=>n.text.length>16000))throw new Error('O conteúdo passa do limite de uma importação. Divida o PDF e tente novamente.');
 return {...parsed,pages:pages.length,visibleNotes};
}
