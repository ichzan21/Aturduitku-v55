import { getAdminDb } from "../_lib/firebaseAdmin.js";
import { getAdminEmails, requireUser } from "../_lib/auth.js";
import { sendNewUserApprovalMessage } from "../_lib/telegram.js";
import { evaluateUserGrowth } from "../_lib/monitoringAlerts.js";
import { secureApi } from "../_lib/httpSecurity.js";
import { getCloudDataPayload } from "../_lib/userCloudData.js";
import { respondToDatabaseError } from "../_lib/databaseErrors.js";
import { invalidateAdminDirectory } from "../_lib/adminUserDirectory.js";
import { bootstrapAccountProfile } from "../_lib/accountProfileBootstrap.js";
import { waitUntil } from "@vercel/functions";

async function reserveTelegramApprovalNotification(db, ref, now) {
  return db.runTransaction(async (tx) => {
    const freshSnap = await tx.get(ref);
    if(!freshSnap.exists) return false;
    const fresh = freshSnap.exists ? freshSnap.data() : {};
    const notifyState = fresh.telegramApprovalNotifyState;
    const startedAtMs = Date.parse(fresh.telegramApprovalNotifyStartedAt || "");
    const hasFreshSendingLock = notifyState === "sending" &&
      Number.isFinite(startedAtMs) && Date.now() - startedAtMs < 45000;
    if (fresh.telegramApprovalNotifiedAt || notifyState === "sent" || hasFreshSendingLock) return false;
    if ((fresh.approvalStatus || "pending_review") !== "pending_review") return false;
    tx.set(ref, { telegramApprovalNotifyState:"sending", telegramApprovalNotifyStartedAt:now }, { merge:true });
    return true;
  });
}

export function createAccountProfileHandler({
  authenticate=requireUser, database=getAdminDb, adminEmails=getAdminEmails,
  notify=sendNewUserApprovalMessage, growth=evaluateUserGrowth,
  invalidate=invalidateAdminDirectory, logger=console, defer=waitUntil,
}={}) {
  return async function handler(req,res) {
    const security=secureApi(req,res,{methods:["GET"]});
    if(security.handled) return;
    if(req.method!=="GET") return res.status(405).json({error:"Method not allowed"});

    let account,db,decoded;
    try {
      decoded=await authenticate(req);
      db=database();
      account=await bootstrapAccountProfile(db,decoded,adminEmails());
      const {existing,patch,changes}=account;
      if(['email','displayName','photoURL','approvalStatus','role'].some(key=>key in changes)) invalidate(db);
      const includeData=String(req.query?.includeData||"")==="1";
      const cloud=includeData?getCloudDataPayload({...existing,...patch}):null;
      res.status(200).json({
        ok:true,
        profile:{
          uid:decoded.uid,email:patch.email,displayName:patch.displayName,photoURL:patch.photoURL,
          role:patch.role,approvalStatus:patch.approvalStatus,createdAt:patch.createdAt,
          approvedAt:existing.approvedAt||patch.approvedAt||null,
          adminNotes:existing.adminNotes||"",buyerEmail:patch.buyerEmail,orderId:patch.orderId,
          paymentStatus:patch.paymentStatus,paymentUpdatedAt:existing.paymentUpdatedAt||null,
        },
        ...(cloud?{cloud}:{}),
      });
    } catch(error) {
      if(respondToDatabaseError(error,res)) return;
      const status=error.status>=400&&error.status<500?error.status:500;
      if(status===500) logger.error("User profile failed",error.message||error);
      return res.status(status).json({error:status===500?"Gagal memuat profil akun":error.message});
    }

    const {ref,patch,created}=account;
    if(!created&&patch.approvalStatus!=="pending_review") return;
    // Keep optional work alive on Vercel without delaying account verification.
    const jobs=[];
    if(created) jobs.push((async()=>{
      try { await growth(db); }
      catch(error) { logger.error("User growth monitoring failed",error.message||error); }
    })());
    if(patch.approvalStatus==="pending_review") jobs.push((async()=>{
      let reserved=false;
      try {
        if(!await reserveTelegramApprovalNotification(db,ref,patch.lastLoginAt)) return;
        reserved=true;
        const result=await notify({uid:decoded.uid,...patch});
        if(!result?.ok) {
          await ref.update({telegramApprovalNotifyState:"skipped",telegramApprovalNotifyError:result?.reason||"telegram_not_sent",
            telegramApprovalNotifyErrorAt:new Date().toISOString()});
        } else {
          await ref.update({telegramApprovalNotifiedAt:patch.lastLoginAt,telegramApprovalMessageId:result.result?.message_id||null,
            telegramApprovalNotifyState:"sent",telegramApprovalNotifyError:""});
        }
      } catch(error) {
        logger.error("Telegram approval notification failed",error.message||error);
        if(!reserved) return;
        await ref.update({telegramApprovalNotifyState:"failed",telegramApprovalNotifyError:error.message||"telegram_failed",
          telegramApprovalNotifyErrorAt:new Date().toISOString()}).catch(()=>{});
      }
    })());
    defer(Promise.all(jobs));
  };
}

export default createAccountProfileHandler();
