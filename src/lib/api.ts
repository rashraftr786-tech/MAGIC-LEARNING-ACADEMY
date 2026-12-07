import { httpsCallable } from "firebase/functions";
import { addDoc, collection, getDocs, query, where, orderBy, limit, serverTimestamp } from "firebase/firestore";
import { db, functions } from "./firebase";
import type { Lesson, Subject } from "../types";

function callable<T,R>(name:string){if(!functions) throw new Error("Firebase is not configured."); return httpsCallable<T,R>(functions,name);}
export async function studentLogin(studentId:string,pin:string){
  const result=await callable<{studentId:string;pin:string},{token:string}>("studentLogin")({studentId,pin});
  return result.data.token;
}
export async function submitRegistration(payload:Record<string,unknown>):Promise<{reference:string}>{
  if(!db) throw new Error("Firebase is not configured. Please try again later.");
  const clean=(key:string,max:number)=>typeof payload[key]==="string"?(payload[key] as string).trim().slice(0,max):"";
  const fullName=clean("fullName",120);
  const guardianName=clean("guardianName",120);
  const mobile=clean("mobile",20);
  const gradeId=clean("gradeId",20);
  const address=clean("address",300);
  const schoolName=clean("schoolName",120);
  const schoolAddress=clean("schoolAddress",300);
  const allowedGrades=["nursery","lkg","ukg","1","2","3","4","5","6","7","8"];

  if(fullName.length<2||guardianName.length<2||!/^\+?[0-9\s()-]{7,20}$/.test(mobile)||!allowedGrades.includes(gradeId)||address.length<3||schoolName.length<2||schoolAddress.length<3){
    throw new Error("Please check all seven registration fields and enter valid details.");
  }

  const reference=`MLA-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,8).toUpperCase()}`;
  try {
    await addDoc(collection(db,"registrationRequests"),{
      fullName,guardianName,mobile,gradeId,address,schoolName,schoolAddress,
      status:"pending",reference,createdAt:serverTimestamp()
    });
  } catch(error) {
    const code=(error as {code?:string})?.code;
    if(code==="permission-denied"){
      throw new Error("Registration was blocked by Firestore Rules. Please publish the updated firestore.rules file in Firebase Console and try again.");
    }
    if(code==="unavailable"){
      throw new Error("Could not connect to Firebase. Check your internet connection and try again.");
    }
    console.error("Student registration submission failed:",error);
    throw new Error("Registration could not be submitted. Please try again. If the problem continues, contact the administrator.");
  }
  return {reference};
}
export async function signCloudinaryUpload(){
  return (await callable<Record<string,never>,{cloudName:string;apiKey:string;timestamp:number;signature:string;folder:string}>("createCloudinarySignature")({})).data;
}
export async function loadSubjects(gradeId:string):Promise<Subject[]>{
  if(!db) return [];
  const snap=await getDocs(query(collection(db,"gradeSubjects"),where("gradeId","==",gradeId),where("enabled","==",true)));
  return snap.docs.map(d=>({id:d.data().subjectId,name:d.data().subjectName,accent:d.data().accent}));
}
export async function loadLessons(gradeId:string,subjectId:string):Promise<Lesson[]>{
  if(!db) return [];
  const snap=await getDocs(query(collection(db,"lessons"),where("gradeId","==",gradeId),where("subjectId","==",subjectId),where("published","==",true),orderBy("order","asc")));
  return snap.docs.map(d=>({id:d.id,...d.data()} as Lesson));
}
export async function loadProgress(uid:string){
  if(!db) return {completed:0,total:0,percent:0};
  const [done,assigned]=await Promise.all([
    getDocs(query(collection(db,"studentProgress"),where("studentUid","==",uid),where("completed","==",true),limit(500))),
    getDocs(query(collection(db,"studentAssignments"),where("studentUid","==",uid),where("eligible","==",true),limit(500)))
  ]);
  const total=assigned.size, completed=done.size;
  return {completed,total,percent:total?Math.round(completed/total*100):0};
}
