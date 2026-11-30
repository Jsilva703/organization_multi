import {occurs,validDate} from './domain.mjs';

export function normalizeLink(link,activity) {
 if(!activity||link?.activityId!==activity.id)return null;
 if(activity.repeat==='once')return {activityId:activity.id,scope:'activity'};
 if(link.scope==='series'||link.scope==='activity')return {activityId:activity.id,scope:'series'};
 if(link.scope==='day'&&validDate(link.date)&&occurs(activity,link.date))
  return {activityId:activity.id,scope:'day',date:link.date};
 return null;
}

export function notesForActivity(notes,id,date){
 return notes.filter(n=>n.link?.activityId===id&&(n.link.scope!=='day'||n.link.date===date))
  .sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.updatedAt-a.updatedAt);
}
