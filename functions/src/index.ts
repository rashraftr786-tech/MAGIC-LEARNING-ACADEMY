import {onCall,HttpsError} from "firebase-functions/v2/https";
import {setGlobalOptions} from "firebase-functions/v2";
import {defineSecret} from "firebase-functions/params";
import {initializeApp} from "firebase-admin/app";
import {getFirestore,FieldValue} from "firebase-admin/firestore";
import {getAuth} from "firebase-admin/auth";
import * as bcrypt from "bcryptjs";
import {v2 as cloudinary} from "cloudinary";
import {randomBytes,createHash} from "node:crypto";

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
