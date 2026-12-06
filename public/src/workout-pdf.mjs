import {readLocalPdf} from './local-pdf.mjs';
import {parseWorkoutPdf,EXERCISE_LIMIT} from './workouts.mjs';

export async function readWorkoutPdf(file,makeId,options){
 const pages=await readLocalPdf(file,{...options,readLinks:true});
 const r=parseWorkoutPdf(pages,makeId);
 if(!r.routine.length)throw new Error('Encontrei texto, mas não reconheci exercícios numerados. Nenhum treino foi salvo.');
 if(r.routine.some(x=>x.exercises.length>EXERCISE_LIMIT||x.notes.length>8000||x.exercises.some(e=>e.details.length>6000||e.sets.length>30)))throw new Error('A ficha passa do limite para uma importação. Divida o arquivo e tente novamente.');
 return {...r,pages:pages.length};
}
