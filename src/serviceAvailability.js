export const DATABASE_QUOTA_CODE = 'DATABASE_QUOTA_EXCEEDED';

export const isDatabaseQuotaError = error => Number(error?.code)===8
  || ['RESOURCE_EXHAUSTED','resource-exhausted',DATABASE_QUOTA_CODE].includes(error?.code)
  || /RESOURCE_EXHAUSTED|quota exceeded|quota limit exceeded/i.test(String(error?.message||''));

export const accountPollingDelay = status => status==='pending_review' ? 60000 : null;

export const accountSnapshotKey = (data,onboarded) => JSON.stringify({data,onboarded:Boolean(onboarded)});

export function accountFailureRecovery(error) {
  const causes=[];
  const seen=new Set();
  for(let current=error;current&&typeof current==='object'&&!seen.has(current);current=current.cause) {
    seen.add(current);
    causes.push(current);
  }
  const terminal=causes.some(item=>[401,403].includes(Number(item.status))
    || ['ACCOUNT_SESSION_CHANGED','auth/user-disabled','auth/user-token-expired','auth/invalid-user-token'].includes(item.code));
  const quota=!terminal&&causes.some(isDatabaseQuotaError);
  const retryable=!terminal&&(quota||causes.some(item=>
    ['API_NETWORK_ERROR','API_TIMEOUT','auth/network-request-failed'].includes(item.code)
    || Number(item.status)===429 || Number(item.status)>=500&&Number(item.status)<=599));
  const cooldowns=causes.map(item=>Number(item.retryAfterSeconds)).filter(value=>Number.isFinite(value)&&value>0);
  const retryAfterSeconds=retryable?Math.max(quota||causes.some(item=>Number(item.status)===429)?60:0,...cooldowns):0;
  return {quota,retryable,retryAfterSeconds};
}
