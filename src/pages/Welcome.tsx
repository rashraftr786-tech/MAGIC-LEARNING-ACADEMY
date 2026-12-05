import { useState } from "react";
import { motion } from "framer-motion";
import { BookOpen, ShieldCheck, UserPlus, ArrowLeft, Eye, EyeOff } from "lucide-react";
import { signInWithEmailAndPassword, signInWithCustomToken, sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../lib/firebase";
import { studentLogin, submitRegistration } from "../lib/api";
import { Page } from "../components/Shell";
import { GRADES } from "../types";

type Mode="home"|"student"|"admin"|"signup"|"forgot";
export default function Welcome(){
 const [mode,setMode]=useState<Mode>("home"),[studentId,setStudentId]=useState(""),[pin,setPin]=useState(""),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[show,setShow]=useState(false),[busy,setBusy]=useState(false),[msg,setMsg]=useState("");
 const [form,setForm]=useState<Record<string,string>>({});
 const update=(k:string,v:string)=>setForm(p=>({...p,[k]:v}));
 async function run(fn:()=>Promise<unknown>){setBusy(true);setMsg("");try{await fn();}catch(e){setMsg(e instanceof Error?e.message:"Something went wrong. Please try again.");}finally{setBusy(false);}}
 const back=()=>{setMsg("");setMode("home");};
 return <Page><section className="welcome-wrap">
  <div className="hero-orbs"><span/><span/><span/></div>
  <div className="hero-copy"><div className="lion">🦁</div><p className="kicker">YOUR ADVENTURE STARTS HERE</p><h1>MAGIC <span>LEARNING</span><br/>ACADEMY</h1><p className="tagline">Explore • Learn • Play • Achieve</p><div className="grade-ribbon">NURSERY TO CLASS 8</div></div>
  <div className="auth-card glass">
   {mode==="home"&&<><h2>Welcome, Explorer!</h2><p className="muted">Choose your way into the learning world.</p><button className="btn primary full" onClick={()=>setMode("student")}><BookOpen/> STUDENT LOGIN</button><button className="btn secondary full" onClick={()=>setMode("admin")}><ShieldCheck/> ADMIN LOGIN</button><button className="btn warm full" onClick={()=>setMode("signup")}><UserPlus/> STUDENT SIGN UP</button><p className="tiny muted">A safe, joyful place to learn every day.</p></>}
   {mode!=="home"&&<><button className="btn ghost" onClick={back}><ArrowLeft size={18}/> BACK</button>
    {mode==="student"&&<><h2>Student Login</h2><label>Student ID<input value={studentId} onChange={e=>setStudentId(e.target.value)} autoComplete="username" placeholder="Enter your Student ID"/></label><label>Student PIN<div className="input-wrap"><input value={pin} onChange={e=>setPin(e.target.value)} type={show?"text":"password"} inputMode="numeric" autoComplete="current-password" placeholder="Enter your PIN"/><button className="eye" onClick={()=>setShow(!show)} type="button">{show?<EyeOff/>:<Eye/>}</button></div></label><button disabled={busy||!studentId||!pin} className="btn primary full" onClick={()=>run(async()=>{const token=await studentLogin(studentId.trim(),pin);if(!auth)throw Error("Firebase is not configured.");await signInWithCustomToken(auth,token);})}>{busy?"Signing in…":"SIGN IN"}</button><button className="text-btn" onClick={()=>setMode("forgot")}>Forgot PIN?</button></>}
    {mode==="admin"&&<><h2>Administrator Login</h2><label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Admin email"/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Password"/></label><button disabled={busy||!email||!password} className="btn primary full" onClick={()=>run(async()=>{if(!auth)throw Error("Firebase is not configured.");await signInWithEmailAndPassword(auth,email,password);})}>{busy?"Signing in…":"SIGN IN"}</button><button className="text-btn" onClick={()=>setMode("forgot")}>Forgot Password?</button></>}
    {mode==="forgot"&&<><h2>Account Recovery</h2><p className="muted">For administrator password recovery, enter the email registered with Firebase. Student PIN recovery must be completed by the school administrator after identity verification.</p><label>Administrator email<input type="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><button className="btn primary full" onClick={()=>run(async()=>{if(!auth)throw Error("Firebase is not configured.");await sendPasswordResetEmail(auth,email);setMsg("Password recovery email sent, if the account exists.");})}>SEND RESET EMAIL</button></>}
    {mode==="signup"&&<><h2>Student Registration</h2><p className="muted">An administrator must approve your application before login is enabled.</p><div className="form-grid">
      {["fullName","dateOfBirth","guardianName","mobile","email","schoolName","schoolAddress","district","state","session","address"].map(k=><label key={k}>{({fullName:"Student full name",dateOfBirth:"Date of birth",guardianName:"Parent / guardian",mobile:"Parent mobile",email:"Email (optional)",schoolName:"School name",schoolAddress:"School address",district:"District",state:"State",session:"Academic session",address:"Residential address"} as Record<string,string>)[k]}<input type={k==="dateOfBirth"?"date":k==="email"?"email":"text"} value={form[k]||""} onChange={e=>update(k,e.target.value)} required={!["email"].includes(k)}/></label>)}
      <label>Requested class<select value={form.gradeId||""} onChange={e=>update("gradeId",e.target.value)}><option value="">Select class</option>{GRADES.map(g=><option key={g.id} value={g.id}>{g.label}</option>)}</select></label>
      <label>Gender<select value={form.gender||""} onChange={e=>update("gender",e.target.value)}><option value="">Select</option><option>Female</option><option>Male</option><option>Prefer not to say</option></select></label>
    </div><button disabled={busy} className="btn warm full" onClick={()=>run(async()=>{const required=["fullName","dateOfBirth","guardianName","mobile","schoolName","district","state","session","address","gradeId"];if(required.some(k=>!form[k]?.trim()))throw Error("Please complete all required fields.");const r=await submitRegistration(form);setMsg(`Application submitted. Reference: ${(r as {reference:string}).reference}. Approval is required before access is granted.`);setMode("home");})}>{busy?"Submitting…":"SUBMIT REGISTRATION"}</button></>}
    {msg&&<div className="notice" role="status">{msg}</div>}
   </>}
  </div>
 </section></Page>;
}
