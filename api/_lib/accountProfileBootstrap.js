import { changedProfileFields } from './userProfilePatch.js';

const statuses=['approved','pending_review','rejected'];

function profilePlan(snapshot,decoded,isAdmin,now) {
  const existing=snapshot.exists?snapshot.data()||{}:{};
  const role=isAdmin?'admin':'user';
  const approvalStatus=isAdmin?'approved':statuses.includes(existing.approvalStatus)?existing.approvalStatus:'pending_review';
  const patch={
    email:decoded.email||existing.email||'',
    displayName:decoded.name||existing.displayName||'',
    photoURL:decoded.picture||existing.photoURL||'',
    role,approvalStatus,
    authProvider:decoded.firebase?.sign_in_provider||existing.authProvider||'unknown',
    buyerEmail:existing.buyerEmail||'',orderId:existing.orderId||'',
    paymentStatus:existing.paymentStatus||'pending_info',
    createdAt:existing.createdAt||now,lastLoginAt:now,lastSeenAt:now,
  };
  if(approvalStatus==='approved'&&!existing.approvedAt) {
    patch.approvedAt=now;
    patch.approvedBy=isAdmin?'system:admin-email':existing.approvedBy||'system:legacy-user';
  }
  return {existing,patch,changes:changedProfileFields(existing,patch),created:!snapshot.exists};
}

export async function bootstrapAccountProfile(db,decoded,adminEmails,now=new Date().toISOString()) {
  const email=String(decoded.email||'').toLowerCase();
  const isAdmin=decoded.admin===true||adminEmails.includes(email);
  const ref=db.collection('users').doc(decoded.uid);
  const initial=profilePlan(await ref.get(),decoded,isAdmin,now);
  if(!Object.keys(initial.changes).length) return {...initial,ref};
  // Re-read under a transaction so a concurrent admin approval or data save wins.
  const result=await db.runTransaction(async tx=>{
    const fresh=profilePlan(await tx.get(ref),decoded,isAdmin,now);
    if(Object.keys(fresh.changes).length) tx.set(ref,fresh.changes,{merge:true});
    return fresh;
  });
  return {...result,ref};
}
