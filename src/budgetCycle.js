const pad=value=>String(value).padStart(2,'0');
const stamp=date=>date.toISOString().slice(0,10);
const dayMs=86400000;
export const budgetDay=value=>Number.isInteger(value)&&value>=1&&value<=31?value:1;

// Anchor each month independently: a February cutoff must not move March's payday.
function boundary(year,month,day) {
  const last=new Date(Date.UTC(year,month+1,0)).getUTCDate();
  return Date.UTC(year,month,Math.min(day,last));
}

export function cycleForDate(date,startDay) {
  const key=String(date||'').slice(0,10);
  const day=budgetDay(startDay);
  if(day===1||!/^\d{4}-\d{2}-\d{2}$/.test(key)) return key.slice(0,7);
  const [year,month]=key.split('-').map(Number);
  return key<stamp(new Date(boundary(year,month-1,day)))
    ?stamp(new Date(Date.UTC(year,month-2,1))).slice(0,7):key.slice(0,7);
}

export function cycleRange(key,startDay) {
  const [year,month]=key.split('-').map(Number),day=budgetDay(startDay);
  const first=boundary(year,month-1,day),next=boundary(year,month,day);
  return {start:stamp(new Date(first)),end:stamp(new Date(next-dayMs)),days:(next-first)/dayMs};
}

export function inclusiveDays(start,end) {
  return Math.max(0,1+(Date.parse(end)-Date.parse(start))/dayMs);
}
