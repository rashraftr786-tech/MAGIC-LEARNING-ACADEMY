import {onCall,HttpsError} from "firebase-functions/v2/https";
import {setGlobalOptions} from "firebase-functions/v2";
import {defineSecret} from "firebase-functions/params";
import {initializeApp} from "firebase-admin/app";
import {getFirestore,FieldValue} from "firebase-admin/firestore";
import {getAuth} from "firebase-admin/auth";
import * as bcrypt from "bcryptjs";
import {v2 as cloudinary} from "cloudinary";
import {randomBytes,randomInt} from "node:crypto";

initializeApp();
setGlobalOptions({region:"asia-south1",maxInstances:10});
const db=getFirestore();
const cloudName=defineSecret("CLOUDINARY_CLOUD_NAME");
const cloudKey=defineSecret("CLOUDINARY_API_KEY");
const cloudSecret=defineSecret("CLOUDINARY_API_SECRET");
const clean=(v:unknown,max=180)=>typeof v==="string"?v.trim().slice(0,max):"";

export const submitRegistration=onCall(async req=>{
 const d=req.data||{};
 const fullName=clean(d.fullName),guardianName=clean(d.guardianName),mobile=clean(d.mobile,20),gradeId=clean(d.gradeId,20);
 if(fullName.length<2||guardianName.length<2||mobile.length<7||!gradeId)throw new HttpsError("invalid-argument","Please provide valid student, guardian, mobile and grade details.");
 const allowed=["nursery","lkg","ukg","1","2","3","4","5","6","7","8"];
 if(!allowed.includes(gradeId))throw new HttpsError("invalid-argument","Invalid requested class.");
 const reference="MLA-"+Date.now().toString(36).toUpperCase()+"-"+randomBytes(3).toString("hex").toUpperCase();
 const data={fullName,guardianName,mobile,gradeId,dateOfBirth:clean(d.dateOfBirth,20),gender:clean(d.gender,30),email:clean(d.email,120),schoolName:clean(d.schoolName),schoolAddress:clean(d.schoolAddress),district:clean(d.district),state:clean(d.state),session:clean(d.session,30),address:clean(d.address,300),status:"pending",reference,createdAt:FieldValue.serverTimestamp()};
 await db.collection("registrationRequests").add(data);
 return {reference};
});

export const studentLogin=onCall({enforceAppCheck:true},async req=>{
 const studentId=clean(req.data?.studentId,50).toUpperCase(),pin=clean(req.data?.pin,32);
 if(!studentId||pin.length<4)throw new HttpsError("invalid-argument","Enter a valid Student ID and PIN.");
 const q=await db.collection("students").where("studentId","==",studentId).limit(1).get();
 if(q.empty)throw new HttpsError("unauthenticated","Student ID or PIN is incorrect.");
 const s=q.docs[0],d=s.data();
 if(d.active!==true||d.registrationStatus!=="approved"||typeof d.pinHash!=="string")throw new HttpsError("permission-denied","This student account is not active. Contact the academy.");
 const valid=await bcrypt.compare(pin,d.pinHash);
 if(!valid)throw new HttpsError("unauthenticated","Student ID or PIN is incorrect.");
 const uid=String(d.authUid||s.id);
 const user=await db.collection("users").doc(uid).get();
 if(!user.exists||user.data()?.role!=="student")throw new HttpsError("failed-precondition","Student account linkage is incomplete.");
 const token=await getAuth().createCustomToken(uid,{role:"student"});
 return {token};
});

export const createCloudinarySignature=onCall({secrets:[cloudName,cloudKey,cloudSecret],enforceAppCheck:true},async req=>{
 if(!req.auth)throw new HttpsError("unauthenticated","Sign in first.");
 const user=await db.collection("users").doc(req.auth.uid).get();
 if(!user.exists)throw new HttpsError("permission-denied","Account not found.");
 const role=user.data()?.role;
 if(!["student","teacher","admin","superAdmin"].includes(role))throw new HttpsError("permission-denied","Not authorised.");
 cloudinary.config({cloud_name:cloudName.value(),api_key:cloudKey.value(),api_secret:cloudSecret.value(),secure:true});
 const timestamp=Math.floor(Date.now()/1000),folder="magic-learning-academy/"+req.auth.uid;
 const signature=cloudinary.utils.api_sign_request({timestamp,folder},cloudSecret.value());
 return {cloudName:cloudName.value(),apiKey:cloudKey.value(),timestamp,signature,folder};
});

export const submitQuiz=onCall({enforceAppCheck:true},async req=>{
 if(!req.auth)throw new HttpsError("unauthenticated","Sign in to submit a quiz.");
 const uid=req.auth.uid,activityId=clean(req.data?.activityId,150),answers=req.data?.answers;
 if(!activityId||!Array.isArray(answers)||answers.length>100)throw new HttpsError("invalid-argument","Invalid quiz submission.");
 const userSnap=await db.collection("users").doc(uid).get();
 if(!userSnap.exists||userSnap.data()?.role!=="student")throw new HttpsError("permission-denied","Student account required.");
 const activity=await db.collection("activities").doc(activityId).get();
 if(!activity.exists||activity.data()?.published!==true)throw new HttpsError("not-found","Quiz is unavailable.");
 const student=await db.collection("students").where("authUid","==",uid).limit(1).get();
 if(student.empty)throw new HttpsError("failed-precondition","Student profile missing.");
 const studentData=student.docs[0].data();
 if(studentData.active!==true)throw new HttpsError("permission-denied","Student account is inactive.");
 const questions=await db.collection("activities").doc(activityId).collection("questions").orderBy("order","asc").get();
 const keys=await db.collection("privateAnswerKeys").doc(activityId).get();
 if(!keys.exists)throw new HttpsError("failed-precondition","Answer key is not configured.");
 const keyData=keys.data()||{},submitted=new Map<string,string>(answers.map((a:any)=>[clean(a.questionId,150),clean(a.answer,500)]));
 let score=0,total=0;
 questions.docs.forEach(q=>{total++;const expected=String(keyData[q.id]??"").trim().toLowerCase();const actual=(submitted.get(q.id)||"").trim().toLowerCase();if(expected&&actual===expected)score++;});
 const percent=total?Math.round(score/total*100):0;
 const points=score*10+(percent>=80?10:0)+(percent===100?20:0);
 const attempt=db.collection("quizAttempts").doc();
 await db.runTransaction(async tx=>{
  tx.create(attempt,{studentUid:uid,studentId:studentData.studentId,gradeId:studentData.gradeId,activityId,score,total,percent,points,createdAt:FieldValue.serverTimestamp()});
  tx.set(db.collection("studentPoints").doc(uid),{uid,points:FieldValue.increment(points),updatedAt:FieldValue.serverTimestamp()},{merge:true});
 });
 return {attemptId:attempt.id,score,total,percent,points};
});



async function requireAcademyAdmin(uid:string){
 const actor=await db.collection("users").doc(uid).get();
 if(!actor.exists||!(["admin","superAdmin"].includes(String(actor.data()?.role))))
  throw new HttpsError("permission-denied","Only an active Academy Administrator can perform this action.");
 if(actor.data()?.active===false) throw new HttpsError("permission-denied","This administrator account is inactive.");
 return actor;
}

function gradeCode(gradeId:string){
 const map:Record<string,string>={nursery:"NUR",lkg:"LKG",ukg:"UKG"};
 return map[gradeId]||`C${gradeId}`;
}

// Approving a request creates the student record and the matching users/{uid}
// profile in one Firestore transaction. The PIN is returned once and only its
// bcrypt hash is stored in Firestore.
export const approveRegistration=onCall(async req=>{
 if(!req.auth) throw new HttpsError("unauthenticated","Sign in as an administrator.");
 await requireAcademyAdmin(req.auth.uid);
 const requestId=clean(req.data?.requestId,150);
 if(!requestId) throw new HttpsError("invalid-argument","Registration request ID is required.");
 const requestRef=db.collection("registrationRequests").doc(requestId);
 const requestSnap=await requestRef.get();
 if(!requestSnap.exists) throw new HttpsError("not-found","Registration request was not found.");
 const r=requestSnap.data()!;
 if(r.status!=="pending") throw new HttpsError("failed-precondition",`This request is already ${String(r.status||"processed")}.`);
 const allowed=["nursery","lkg","ukg","1","2","3","4","5","6","7","8"];
 if(!allowed.includes(String(r.gradeId))) throw new HttpsError("failed-precondition","The requested grade is not supported.");
 const studentRef=db.collection("students").doc();
 const uid=`mla_${randomBytes(16).toString("hex")}`;
 const studentId=`MLA-${gradeCode(String(r.gradeId))}-${new Date().getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`;
 const pin=String(randomInt(100000,1000000));
 const pinHash=await bcrypt.hash(pin,12);
 const now=FieldValue.serverTimestamp();
 await db.runTransaction(async tx=>{
  const latest=await tx.get(requestRef);
  if(!latest.exists||latest.data()?.status!=="pending") throw new HttpsError("aborted","This registration was already processed. Refresh the registrations list.");
  tx.create(studentRef,{
   authUid:uid,studentId,displayName:clean(r.fullName,120),gradeId:String(r.gradeId),
   guardianName:clean(r.guardianName,120),contact:clean(r.mobile,20),address:clean(r.address,300),
   schoolName:clean(r.schoolName,120),schoolAddress:clean(r.schoolAddress,300),
   registrationRequestId:requestId,registrationReference:clean(r.reference,60),
   registrationStatus:"approved",active:true,pinHash,createdAt:now,approvedAt:now,approvedBy:req.auth!.uid
  });
  tx.create(db.collection("users").doc(uid),{
   uid,role:"student",displayName:clean(r.fullName,120),studentId,gradeId:String(r.gradeId),
   active:true,guardianName:clean(r.guardianName,120),contact:clean(r.mobile,20),
   createdAt:now,updatedAt:now
  });
  tx.update(requestRef,{status:"approved",reviewedAt:now,approvedAt:now,reviewedBy:req.auth!.uid,studentDocId:studentRef.id,studentUid:uid,studentId});
  tx.create(db.collection("auditLogs").doc(),{actorUid:req.auth!.uid,action:"registration_approved",targetId:requestId,metadata:{studentDocId:studentRef.id,studentId},createdAt:now});
 });
 return {success:true,studentDocId:studentRef.id,studentUid:uid,studentId,pin,studentName:clean(r.fullName,120),guardianName:clean(r.guardianName,120),parentMobile:clean(r.mobile,20),gradeId:String(r.gradeId),reference:clean(r.reference,60)};
});

export const rejectRegistration=onCall(async req=>{
 if(!req.auth) throw new HttpsError("unauthenticated","Sign in as an administrator.");
 await requireAcademyAdmin(req.auth.uid);
 const requestId=clean(req.data?.requestId,150),note=clean(req.data?.note,500);
 if(!requestId) throw new HttpsError("invalid-argument","Registration request ID is required.");
 const ref=db.collection("registrationRequests").doc(requestId);
 await db.runTransaction(async tx=>{
  const snap=await tx.get(ref);
  if(!snap.exists) throw new HttpsError("not-found","Registration request was not found.");
  if(snap.data()?.status!=="pending") throw new HttpsError("failed-precondition","Only pending requests can be rejected.");
  tx.update(ref,{status:"rejected",reviewedAt:FieldValue.serverTimestamp(),reviewedBy:req.auth!.uid,rejectionNote:note});
  tx.create(db.collection("auditLogs").doc(),{actorUid:req.auth!.uid,action:"registration_rejected",targetId:requestId,metadata:{note},createdAt:FieldValue.serverTimestamp()});
 });
 return {success:true};
});

export const setStudentActive=onCall(async req=>{
 if(!req.auth) throw new HttpsError("unauthenticated","Sign in as an administrator.");
 await requireAcademyAdmin(req.auth.uid);
 const studentDocId=clean(req.data?.studentDocId,150),active=req.data?.active;
 if(!studentDocId||typeof active!=="boolean") throw new HttpsError("invalid-argument","Student and active status are required.");
 const ref=db.collection("students").doc(studentDocId),snap=await ref.get();
 if(!snap.exists) throw new HttpsError("not-found","Student record was not found.");
 const d=snap.data()!,uid=String(d.authUid||"");
 const batch=db.batch();
 batch.update(ref,{active,updatedAt:FieldValue.serverTimestamp()});
 if(uid) batch.set(db.collection("users").doc(uid),{active,updatedAt:FieldValue.serverTimestamp()},{merge:true});
 batch.create(db.collection("auditLogs").doc(),{actorUid:req.auth.uid,action:active?"student_activated":"student_deactivated",targetId:studentDocId,createdAt:FieldValue.serverTimestamp()});
 await batch.commit();
 return {success:true,active};
});

export const resetStudentPin=onCall(async req=>{
 if(!req.auth) throw new HttpsError("unauthenticated","Sign in as an administrator.");
 await requireAcademyAdmin(req.auth.uid);
 const studentDocId=clean(req.data?.studentDocId,150),mobileLast4=clean(req.data?.mobileLast4,4);
 if(!studentDocId||!/^\\d{4}$/.test(mobileLast4)) throw new HttpsError("invalid-argument","Student record and last four guardian-mobile digits are required.");
 const ref=db.collection("students").doc(studentDocId),snap=await ref.get();
 if(!snap.exists) throw new HttpsError("not-found","Student record was not found.");
 const registeredMobile=String(snap.data()?.contact||"").replace(/\\D/g,"");
 if(registeredMobile.length<4||registeredMobile.slice(-4)!==mobileLast4) throw new HttpsError("permission-denied","Identity verification failed. Check the guardian mobile number against the school record.");
 if(snap.data()?.active!==true) throw new HttpsError("failed-precondition","Activate the student before resetting credentials.");
 const pin=String(randomInt(100000,1000000)),pinHash=await bcrypt.hash(pin,12);
 await ref.update({pinHash,updatedAt:FieldValue.serverTimestamp()});
 await db.collection("auditLogs").add({actorUid:req.auth.uid,action:"student_pin_reset",targetId:studentDocId,metadata:{identityVerifiedBy:"guardian_mobile_last4"},createdAt:FieldValue.serverTimestamp()});
 return {success:true,pin,studentId:String(snap.data()?.studentId||""),studentName:String(snap.data()?.displayName||"")};
});

export const setInitialStudentPin=onCall({enforceAppCheck:true},async req=>{
 if(!req.auth)throw new HttpsError("unauthenticated","Sign in first.");
 const actor=await db.collection("users").doc(req.auth.uid).get();
 if(!["admin","superAdmin"].includes(actor.data()?.role))throw new HttpsError("permission-denied","Administrator required.");
 const studentDocId=clean(req.data?.studentDocId,150),pin=clean(req.data?.pin,32);
 if(pin.length<6||!/^\\d+$/.test(pin))throw new HttpsError("invalid-argument","PIN must contain at least 6 digits.");
 const ref=db.collection("students").doc(studentDocId),snap=await ref.get();
 if(!snap.exists)throw new HttpsError("not-found","Student not found.");
 const pinHash=await bcrypt.hash(pin,12);
 await ref.update({pinHash,updatedAt:FieldValue.serverTimestamp()});
 await db.collection("auditLogs").add({actorUid:req.auth.uid,action:"student_pin_reset",targetId:studentDocId,createdAt:FieldValue.serverTimestamp()});
 return {success:true};
});


// Recover an already-approved legacy registration. The school administrator
// must verify the last four digits of the guardian's registered mobile number.
// This either repairs the existing linked student record or creates one when
// the older approval flow created only the registration request.
export const recoverApprovedStudentAccount=onCall(async req=>{
 if(!req.auth) throw new HttpsError("unauthenticated","Sign in as an administrator.");
 await requireAcademyAdmin(req.auth.uid);
 const requestId=clean(req.data?.requestId,150);
 const mobileLast4=clean(req.data?.mobileLast4,4);
 if(!requestId||!/^\d{4}$/.test(mobileLast4))
  throw new HttpsError("invalid-argument","Registration reference and the last four guardian-mobile digits are required.");

 const requestRef=db.collection("registrationRequests").doc(requestId);
 const requestSnap=await requestRef.get();
 if(!requestSnap.exists) throw new HttpsError("not-found","Registration request was not found.");
 const r=requestSnap.data()!;
 if(r.status!=="approved") throw new HttpsError("failed-precondition","Only an already-approved registration can use this recovery process.");
 const registeredMobile=String(r.mobile||"").replace(/\D/g,"");
 if(registeredMobile.length<4||registeredMobile.slice(-4)!==mobileLast4)
  throw new HttpsError("permission-denied","Identity verification failed. Check the guardian mobile number against the school's registration record.");

 let candidate:any=null;
 const linkedId=clean(r.studentDocId,150);
 if(linkedId){
  const linked=await db.collection("students").doc(linkedId).get();
  if(linked.exists) candidate=linked;
 }
 if(!candidate){
  const byRequest=await db.collection("students").where("registrationRequestId","==",requestId).limit(3).get();
  if(byRequest.size>1) throw new HttpsError("failed-precondition","Multiple student records match this registration. Contact technical support; no changes were made.");
  if(!byRequest.empty) candidate=byRequest.docs[0];
 }
 if(!candidate && r.reference){
  const byReference=await db.collection("students").where("registrationReference","==",String(r.reference)).limit(3).get();
  if(byReference.size>1) throw new HttpsError("failed-precondition","Multiple student records match this reference. Contact technical support; no changes were made.");
  if(!byReference.empty) candidate=byReference.docs[0];
 }
 if(candidate && candidate.data().active===false)
  throw new HttpsError("failed-precondition","This student account is inactive. Activate it through the Student Directory before recovering access.");

 const studentRef=candidate?candidate.ref:db.collection("students").doc();
 const existing=candidate?.data()||{};
 const uid=String(existing.authUid||r.studentUid||`mla_${randomBytes(16).toString("hex")}`);
 const studentId=String(existing.studentId||r.studentId||`MLA-${gradeCode(String(r.gradeId||""))}-${new Date().getFullYear()}-${randomBytes(3).toString("hex").toUpperCase()}`);
 const pin=String(randomInt(100000,1000000));
 const pinHash=await bcrypt.hash(pin,12);
 const now=FieldValue.serverTimestamp();
 const studentData={
  authUid:uid,studentId,displayName:clean(existing.displayName||r.fullName,120),
  gradeId:String(existing.gradeId||r.gradeId||""),guardianName:clean(existing.guardianName||r.guardianName,120),
  contact:clean(existing.contact||r.mobile,20),address:clean(existing.address||r.address,300),
  schoolName:clean(existing.schoolName||r.schoolName,120),schoolAddress:clean(existing.schoolAddress||r.schoolAddress,300),
  registrationRequestId:requestId,registrationReference:clean(existing.registrationReference||r.reference,60),
  registrationStatus:"approved",active:true,pinHash,updatedAt:now,
  ...(!candidate?{createdAt:now,approvedAt:now,approvedBy:req.auth.uid}:{})
 };
 await db.runTransaction(async tx=>{
  const latest=await tx.get(requestRef);
  if(!latest.exists||latest.data()?.status!=="approved")
   throw new HttpsError("aborted","Registration status changed. Refresh and try again.");
  const userRef=db.collection("users").doc(uid);
  const existingUser=await tx.get(userRef);
  if(existingUser.exists&&existingUser.data()?.role!=="student")
   throw new HttpsError("failed-precondition","The linked user ID belongs to a non-student account. No changes were made; contact technical support.");
  if(candidate){
   const latestStudent=await tx.get(studentRef);
   if(!latestStudent.exists) throw new HttpsError("aborted","The linked student record changed. Refresh and try again.");
   if(latestStudent.data()?.active===false) throw new HttpsError("failed-precondition","This student account is inactive.");
   tx.set(studentRef,studentData,{merge:true});
  }else{
   tx.create(studentRef,studentData);
  }
  tx.set(userRef,{
   uid,role:"student",displayName:studentData.displayName,studentId,gradeId:studentData.gradeId,
   active:true,guardianName:studentData.guardianName,contact:studentData.contact,
   updatedAt:now,...(!candidate?{createdAt:now}:{})
  },{merge:true});
  tx.update(requestRef,{studentDocId:studentRef.id,studentUid:uid,studentId,recoveredAt:now,recoveredBy:req.auth!.uid});
  tx.create(db.collection("auditLogs").doc(),{
   actorUid:req.auth!.uid,action:candidate?"student_account_recovered":"student_account_created_from_approved_registration",
   targetId:studentRef.id,metadata:{requestId,studentId,identityVerifiedBy:"guardian_mobile_last4"},createdAt:now
  });
 });
 return {success:true,studentDocId:studentRef.id,studentUid:uid,studentId,pin,
  studentName:studentData.displayName,guardianName:studentData.guardianName,
  parentMobile:studentData.contact,gradeId:studentData.gradeId,reference:studentData.registrationReference};
});
