import {cycleRange,inclusiveDays} from './budgetCycle.js';

const asNumber = value => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export function getDailyBudgetBreakdown({ year, monthIndex, totalBudget, totalUsed, now = new Date(), startDay=1 }) {
  const activeYear = Number(year);
  const activeMonth = Number(monthIndex);
  const budget = Math.max(asNumber(totalBudget), 0);
  const used = Math.max(asNumber(totalUsed), 0);
  const remainingBudget = Math.max(budget - used, 0);
  const range=cycleRange(`${activeYear}-${String(activeMonth+1).padStart(2,'0')}`,startDay);
  const today=new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())).toISOString().slice(0,10);
  const daysInMonth=range.days;
  const daysRemaining=Math.min(daysInMonth,inclusiveDays(today,range.end));

  return {
    totalBudget: budget,
    totalUsed: used,
    remainingBudget,
    currentDay: Math.min(daysInMonth,inclusiveDays(range.start,today)),
    daysInMonth,
    daysRemaining,
    dailyBudget: daysRemaining > 0 ? remainingBudget / daysRemaining : 0,
  };
}
