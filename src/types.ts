export type Role = "student" | "teacher" | "admin" | "superAdmin";
export type Grade = "nursery" | "lkg" | "ukg" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8";
export interface AcademyUser {
  uid: string; role: Role; displayName: string; photoUrl?: string;
  studentId?: string; gradeId?: Grade; points?: number; active?: boolean;
}
export interface Subject { id: string; name: string; icon?: string; accent?: string; }
export interface Lesson {
  id: string; title: string; chapterTitle?: string; content?: Array<{type:string;text?:string;url?:string;alt?:string}>;
  gradeId: string; subjectId: string; published: boolean; order?: number; activityId?: string;
}
export const GRADES: {id:Grade;label:string}[] = [
  {id:"nursery",label:"Nursery"},{id:"lkg",label:"LKG"},{id:"ukg",label:"UKG"},
  ...Array.from({length:8},(_,i)=>({id:String(i+1) as Grade,label:`Class ${i+1}`}))]
