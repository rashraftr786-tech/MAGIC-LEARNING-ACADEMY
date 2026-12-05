import { useEffect, useState } from "react";
import { collection, getDocs, query, orderBy, limit, doc, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../state/AuthContext";
import { Page } from "../components/Shell";
import { GRADES } from "../types";
export default function Admin(){
 const {user,logout}=useAuth();const [tab,setTab]=useState("overview"),[students,setStudents]=useState<Array<Record<string,unknown>>>([]),[requests,setRequests]=useState<Array<Record<string,unknown>>[]>([]),[error,setError]=useState("");
 async function refresh(){if(!db)return;try{const [s,r]=await Promise.all([getDocs(query(collection(db,"students"),orderBy("displayName"),limit(200))),getDocs(query(collection(db,"registrationRequests"),orderBy("createdAt","desc"),limit(100)))]);setStudents(s.docs.map(d=>({id:d.id,...d.data()})));setRequests(r.docs.map(d=>({id:d.id,...d.data()})));}catch(e){setError(e instanceof Error?e.message:"Could not load admin records.");}}
 useEffect(()=>{refresh();},[]);
 async function setStatus(id:string,status:string){if(!db)return;try{await updateDoc(doc(db,"registrationRequests",id),{status,reviewedAt:new Date()});await refresh();}catch(e){setError(e instanceof Error?e.message:"Update failed.");}}
 if(!["admin","superAdmin","teacher"].includes(user?.role||""))return <Page><h1>Access denied</h1><p>This account does not have an administrative role.</p></Page>;
 return <Page><header className="admin-head"><div><p className="kicker">MAGIC LEARNING ACADEMY</p><h1>Academy Control Centre</h1><p className="muted">Signed in as {user?.displayName} · {user?.role}</p></div><button className="btn ghost" onClick={logout}>Sign Out</button></header>
 <nav className="admin-tabs">{["overview","students","registrations","curriculum","reports"].map(t=><button className={tab===t?"active":""} onClick={()=>setTab(t)} key={t}>{t}</button>)}</nav>
 {tab==="overview"&&<div className="admin-stats"><div className="glass stat"><strong>{students.length}</strong><span>Student records</span></div><div className="glass stat"><strong>{requests.filter(r=>r.status==="pending").length}</strong><span>Pending registrations</span></div><div className="glass stat"><strong>11</strong><span>Supported grades</span></div></div>}
 {tab==="students"&&<><h2>Student Records</h2><div className="table-wrap"><table><thead><tr><th>Name</th><th>Student ID</th><th>Grade</th><th>Status</th></tr></thead><tbody>{students.map((s,i)=><tr key={String(s.id||i)}><td>{String(s.displayName||"")}</td><td>{String(s.studentId||"")}</td><td>{String(s.gradeId||"")}</td><td>{String(s.active??"")}</td></tr>)}</tbody></table></div></>}
 {tab==="registrations"&&<><h2>Registration Requests</h2>{requests.map((r,i)=><div className="registration-row glass" key={String(r.id||i)}><div><strong>{String(r.fullName||"Applicant")}</strong><p>{String(r.schoolName||"")} · {String(r.gradeId||"")}</p><small>Status: {String(r.status||"pending")}</small></div>{r.status==="pending"&&<div className="control-row"><button className="btn primary" onClick={()=>setStatus(String(r.id),"approved")}>Mark approved</button><button className="btn ghost" onClick={()=>setStatus(String(r.id),"rejected")}>Reject</button></div>}</div>)}</>}
 {tab==="curriculum"&&<div className="empty-state">Curriculum records are administered in Firestore through the documented schema. A full visual curriculum editor is planned for the next implementation milestone.</div>}
 {tab==="reports"&&<div className="empty-state">Verified quiz attempts and progress data can be queried for reporting. Printable report builder is a subsequent milestone.</div>}
 {error&&<div className="notice error">{error}</div>}
 </Page>;
}