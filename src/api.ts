import { httpsCallable } from "firebase/functions";
import { collection, getDocs, query, where, orderBy, limit } from "firebase/firestore";
import { db, functions } from "./firebase";
import type { Lesson, Subject } from "../types";

function callable<T,R>(name:string){if(!functions) throw new Error("Firebase is not configured."); return httpsCallable<T,R>(functions,name);}
export async function studentLogin(studentId:string,pin:string){
  const result=await callable<{studentId:string;pin:string},{token:string}>("studentLogin")({studentId,pin});
  return result.data.token;
}
export async function submitRegistration(payload:Record<string,unknown>){
  return (await callable<Record<string,unknown>,{reference:string}>("submitRegistration")(payload)).data;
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
