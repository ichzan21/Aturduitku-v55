import assert from 'node:assert/strict';
import { bootstrapAccountProfile } from '../api/_lib/accountProfileBootstrap.js';
import { createAccountProfileHandler as createHandler } from '../api/users/me.js';
import { sendNewUserApprovalMessage } from '../api/_lib/telegram.js';

const decoded={uid:'qa-profile',email:'profile@example.invalid',name:'QA Profile',firebase:{sign_in_provider:'password'}};
const now=new Date().toISOString();
const finances={data:{dompet:[{id:'cash',saldo:'1250000'}],txs:[{id:'existing',jml:'50000'}]},
  dataVersion:8,onboarded:true,updatedAt:'2026-11-01T08:00:00Z',lastBackupAt:'2026-11-01T09:00:00Z',
  confirmedResetVersion:3,backups:['existing-backup']};

function database(initial,{beforeTransaction,failTransaction}={}) {
  let record=initial===undefined?undefined:structuredClone(initial),reads=0,transactions=0;
  const writes=[];
  const snapshot=()=>({exists:record!==undefined,data:()=>structuredClone(record)});
  const ref={
    async get(){reads++;return snapshot();},
    async update(patch){
      if(!record) throw new Error('Profile removed');
      writes.push(structuredClone(patch));record={...record,...structuredClone(patch)};
    },
  };
  const db={
    collection(name){assert.equal(name,'users');return {doc(uid){assert.equal(uid,decoded.uid);return ref;}};},
    async runTransaction(action){
      transactions++;
      if(failTransaction===transactions) throw new Error('QA transaction unavailable');
      beforeTransaction?.({get:()=>record,set:value=>{record=structuredClone(value);}},transactions);
      const pending=[];
      const result=await action({async get(target){assert.equal(target,ref);reads++;return snapshot();},
        set(target,patch,options){assert.equal(target,ref);assert.deepEqual(options,{merge:true});pending.push(structuredClone(patch));}});
      for(const patch of pending) {writes.push(patch);record={...record,...patch};}
      return result;
    },
  };
  return {db,ref,writes,remove(){record=undefined;},get record(){return structuredClone(record);},get reads(){return reads;},get transactions(){return transactions;}};
}

const fresh=database();
const created=await bootstrapAccountProfile(fresh.db,decoded,[],now);
assert.equal(created.created,true);
assert.equal(fresh.record.approvalStatus,'pending_review','An authenticated signup is never automatically approved');
assert.equal(fresh.record.role,'user');
assert.equal(fresh.record.email,decoded.email);
assert.equal(fresh.record.authProvider,'password');
assert.equal(fresh.record.data,undefined,'Do not create an empty finance snapshot');
assert.equal(fresh.record.onboarded,undefined);
assert.equal(fresh.record.dataVersion,undefined);
assert.equal(fresh.writes.length,1);
await bootstrapAccountProfile(fresh.db,decoded,[],now);
assert.equal(fresh.writes.length,1,'Repeated profile checks must not write unchanged heartbeat fields');
assert.equal(fresh.transactions,1,'A current profile needs only one document read');

for(const approvalStatus of ['approved','rejected','pending_review']) {
  const old={...finances,email:decoded.email,approvalStatus,role:'user',buyerEmail:'buyer@example.invalid',orderId:'PAID-ORDER',paymentStatus:'paid',adminNotes:'Keep review notes',approvedBy:'owner'};
  const db=database(old);
  const result=await bootstrapAccountProfile(db.db,decoded,[],now);
  assert.equal(result.patch.approvalStatus,approvalStatus);
  assert.equal(db.record.approvalStatus,approvalStatus);
  for(const [key,value] of Object.entries(finances)) assert.deepEqual(db.record[key],value,`Preserve ${key} during profile initialization`);
  for(const patch of db.writes) for(const key of Object.keys(finances)) assert.equal(key in patch,false,'Profile writes must never include financial fields');
  assert.equal(db.record.orderId,'PAID-ORDER');
  assert.equal(db.record.buyerEmail,'buyer@example.invalid');
  assert.equal(db.record.paymentStatus,'paid');
}

const raced=database(undefined,{beforeTransaction(store,count){if(count===1)store.set({
  ...finances,email:decoded.email,role:'user',approvalStatus:'approved',approvedAt:now,approvedBy:'owner',
  paymentStatus:'paid',buyerEmail:'buyer@example.invalid',orderId:'LATEST-ORDER',adminNotes:'Approved concurrently',
});}});
const concurrent=await bootstrapAccountProfile(raced.db,decoded,[],now);
assert.equal(concurrent.created,false);
assert.equal(concurrent.patch.approvalStatus,'approved','A stale missing-profile read must not undo a concurrent approval');
assert.equal(raced.record.approvalStatus,'approved');
assert.equal(raced.record.orderId,'LATEST-ORDER');
assert.equal(raced.record.approvedBy,'owner');
assert.deepEqual(raced.record.data,finances.data);
assert.equal(raced.record.dataVersion,8);

for(const identity of [{...decoded,admin:true},{...decoded,email:'OWNER@EXAMPLE.INVALID'}]) {
  const db=database();
  const result=await bootstrapAccountProfile(db.db,identity,['owner@example.invalid'],now);
  assert.equal(result.patch.role,'admin');
  assert.equal(result.patch.approvalStatus,'approved');
}

function response() {
  let notify;
  const sent=new Promise(resolve=>{notify=resolve;});
  return {sent,bodies:[],headers:{},setHeader(key,value){this.headers[key]=value;},status(value){this.statusCode=value;return this;},
    json(body){this.bodies.push(body);notify(body);return this;}};
}
const request={method:'GET',headers:{},query:{includeData:'1'}};
const logger={error(){}};

function createAccountProfileHandler(options={}) {
  const tasks=[];
  const handler=createHandler({...options,defer:task=>tasks.push(task)});
  return async(req,res)=>{await handler(req,res);await Promise.all(tasks);};
}

let releaseGrowth,releaseNotification,notificationStarted;
const growthGate=new Promise(resolve=>{releaseGrowth=resolve;});
const notificationGate=new Promise(resolve=>{releaseNotification=resolve;});
const notificationReady=new Promise(resolve=>{notificationStarted=resolve;});
const deferred=database();
const deferredResponse=response();
let deferredTask;
const deferredHandler=createHandler({authenticate:async()=>decoded,database:()=>deferred.db,adminEmails:()=>[],invalidate(){},logger,defer:task=>{deferredTask=task;},
  growth:()=>growthGate,notify:()=>{notificationStarted();return notificationGate;}});
const running=deferredHandler(request,deferredResponse);
const body=await deferredResponse.sent;
await running;
assert.equal(deferredResponse.statusCode,200);
assert.equal(body.profile.approvalStatus,'pending_review');
assert.equal(deferred.record.approvalStatus,'pending_review','Persist profile before responding');
await notificationReady;
releaseGrowth();
assert.equal(deferredResponse.bodies.length,1,'Slow optional notifications must not delay or replace the profile response');
releaseNotification({ok:true,result:{message_id:1}});
await deferredTask;
assert.equal(deferred.record.telegramApprovalNotifyState,'sent');

for(const failure of ['growth','notification','reservation']) {
  const db=database(undefined,{failTransaction:failure==='reservation'?2:undefined});
  const res=response();
  await createAccountProfileHandler({authenticate:async()=>decoded,database:()=>db.db,adminEmails:()=>[],invalidate(){},logger,
    growth:async()=>{if(failure==='growth')throw new Error('QA growth unavailable');},
    notify:async()=>{if(failure==='notification')throw new Error('QA Telegram unavailable');return {ok:false,reason:'disabled'};},
  })(request,res);
  assert.equal(res.statusCode,200,`${failure} failure must not turn a persisted profile into a login error`);
  assert.equal(res.bodies.length,1,'Never send a second response after optional work fails');
  assert.equal(res.bodies[0].profile.approvalStatus,'pending_review');
  assert.equal(db.record.approvalStatus,'pending_review');
}

const removed=database(undefined,{beforeTransaction(store,count){if(count===2)store.set(undefined);}});
await createAccountProfileHandler({authenticate:async()=>decoded,database:()=>removed.db,adminEmails:()=>[],invalidate(){},logger,
  growth:async()=>{},notify:async()=>assert.fail('Do not notify or recreate a profile deleted before the background job'),
})(request,response());
assert.equal(removed.record,undefined,'Optional notification work must never recreate a deleted profile');

const removedInFlight=database();
await createAccountProfileHandler({authenticate:async()=>decoded,database:()=>removedInFlight.db,adminEmails:()=>[],invalidate(){},logger,
  growth:async()=>{},notify:async()=>{removedInFlight.remove();return {ok:true};},
})(request,response());
assert.equal(removedInFlight.record,undefined,'Late delivery must not recreate a deleted profile');

const existing=database({...finances,approvalStatus:'approved',role:'user',approvedBy:'owner'});
const existingRes=response();
await createAccountProfileHandler({authenticate:async()=>decoded,database:()=>existing.db,adminEmails:()=>[],invalidate(){},logger,
  growth:async()=>assert.fail('Existing account must not trigger new-user monitoring'),
  notify:async()=>assert.fail('Approved account must not send pending notifications'),
})(request,existingRes);
assert.deepEqual(existingRes.bodies[0].cloud.data,finances.data);
assert.equal(existingRes.bodies[0].cloud.version,8);
assert.equal(existingRes.bodies[0].profile.approvalStatus,'approved');

const failedDb=database(undefined,{failTransaction:1});
const failedRes=response();
await createAccountProfileHandler({authenticate:async()=>decoded,database:()=>failedDb.db,adminEmails:()=>[],invalidate(){},logger})(request,failedRes);
assert.equal(failedRes.statusCode,500,'Never claim profile success when required persistence failed');
assert.equal(failedDb.record,undefined);

for(const req of [{...request,headers:{origin:'https://untrusted.example'}},{...request,method:'POST'}]) {
  const res=response();
  await createAccountProfileHandler({authenticate:async()=>assert.fail('Security checks must precede auth/database access')})(req,res);
  assert.ok([403,405].includes(res.statusCode));
}
const unauthenticated=response();
await createAccountProfileHandler({authenticate:async()=>{throw Object.assign(new Error('Unauthorized'),{status:401});},database:()=>assert.fail('No database access without authentication')})(request,unauthenticated);
assert.equal(unauthenticated.statusCode,401);

const originalFetch=globalThis.fetch;
const oldToken=process.env.TELEGRAM_BOT_TOKEN,oldChat=process.env.TELEGRAM_ADMIN_CHAT_ID;
try {
  process.env.TELEGRAM_BOT_TOKEN='qa-token';process.env.TELEGRAM_ADMIN_CHAT_ID='qa-chat';
  globalThis.fetch=async(_url,options)=>{
    assert.ok(options.signal instanceof AbortSignal,'Approval notifications must have a network deadline');
    return {ok:true,json:async()=>({ok:true,result:{message_id:1}})};
  };
  await sendNewUserApprovalMessage({...decoded,displayName:'QA'});
} finally {
  globalThis.fetch=originalFetch;
  if(oldToken===undefined)delete process.env.TELEGRAM_BOT_TOKEN;else process.env.TELEGRAM_BOT_TOKEN=oldToken;
  if(oldChat===undefined)delete process.env.TELEGRAM_ADMIN_CHAT_ID;else process.env.TELEGRAM_ADMIN_CHAT_ID=oldChat;
}
console.log('Account profile bootstrap passed: atomic initialization, concurrent approval, financial preservation, bounded notifications, response isolation and authorization');
