import { useEffect, useState } from "react";
import { BookOpen, ChevronRight, Trophy, Sparkles, Volume2, Pause, Square } from "lucide-react";
import { collection, getDocs, query, where, orderBy, limit } from "firebase/firestore";
import { db } from "../lib/firebase";
import { loadLessons, loadProgress, loadSubjects } from "../lib/api";
import { useAuth } from "../state/AuthContext";
import type { Lesson, Subject } from "../types";
import Gauge from "../components/Gauge";
import { Back, Page, StudentShell } from "../components/Shell";

type Stage="home"|"subject"|"lesson"|"activity"|"results"|"progress"|"profile"|"achievements"|"leaderboard"|"help"|"settings";
export default function Student(){
 const {user}=useAuth(); const [stage,setStage]=useState<Stage>("home"),[subjects,setSubjects]=useState<Subject[]>([]),[lessons,setLessons]=useState<Lesson[]>([]),[subject,setSubject]=useState<Subject|null>(null),[lesson,setLesson]=useState<Lesson|null>(null),[progress,setProgress]=useState({completed:0,total:0,percent:0}),[loading,setLoading]=useState(false),[error,setError]=useState(""),[question,setQuestion]=useState(0),[answer,setAnswer]=useState(""),[answers,setAnswers]=useState<string[]>([]),[result,setResult]=useState<{score:number;total:number;points:number}|null>(null);
 useEffect(()=>{if(user?.uid)loadProgress(user.uid).then(setProgress).catch(()=>setError("Progress could not be loaded."));},[user?.uid]);
 async function chooseSubject(s:Subject){setSubject(s);setLoading(true);setError("");try{setLessons(await loadLessons(user?.gradeId||"",s.id));setStage("subject");}catch{setError("Lessons could not be loaded. Check your connection.");}finally{setLoading(false);}}
 const back=()=>{if(stage==="home")return;if(stage==="subject")setStage("home");else if(stage==="lesson")setStage("subject");else if(stage==="activity")setStage("lesson");else if(stage==="results")setStage("lesson");else setStage("home");};
 function speak(text:string){if(!("speechSynthesis" in window))return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.rate=.9;window.speechSynthesis.speak(u);}
 function stopSpeak(){window.speechSynthesis?.cancel();}
 async function finishQuiz(){if(!lesson?.activityId||!db||!user)return;setLoading(true);try{
   const snap=await getDocs(query(collection(db,"activities",lesson.activityId,"questions"),limit(30)));
   const qs=snap.docs.map(d=>({id:d.id,...d.data()})) as Array<{id:string;options?:string[];prompt?:string}>;
   const payload=qs.map((q,i)=>({questionId:q.id,answer:answers[i]||""}));
   const {httpsCallable}=await import("firebase/functions");const {functions}=await import("../lib/firebase");if(!functions)throw Error("Functions unavailable");
   const fn=httpsCallable(functions,"submitQuiz");const response=await fn({activityId:lesson.activityId,answers:payload});
   const data=response.data as {score:number;total:number;points:number};setResult(data);setStage("results");loadProgress(user.uid).then(setProgress);
 }catch(e){setError(e instanceof Error?e.message:"Quiz submission failed.");}finally{setLoading(false);}}
 return <StudentShell onNavigate={k=>setStage(k as Stage)}><Page>
  {stage==="home"&&<><div className="student-hello"><div><p className="kicker">READY FOR ANOTHER ADVENTURE?</p><h1>Welcome back,<br/><span>{user?.displayName||"Explorer"}!</span></h1><p className="muted">{user?.gradeId?`Your class: ${user.gradeId==="nursery"?"Nursery":`Class ${user.gradeId}`}`:"Your learning journey"}</p></div><div className="avatar">{user?.photoUrl?<img src={user.photoUrl} alt="Student"/>:"🦁"}</div></div>
   <button className="gauge-button" onClick={()=>setStage("progress")}><Gauge value={progress.percent}/></button>
   <div className="section-heading"><h2>Choose your adventure</h2><span className="pill">{subjects.length} subjects</span></div>
   <div className="subject-grid">{(subjects.length?subjects:[]).map(s=><button key={s.id} className="subject-card" onClick={()=>chooseSubject(s)}><span className="subject-emoji">{s.icon||"📚"}</span><strong>{s.name}</strong><ChevronRight/></button>)}</div>
   {!subjects.length&&<button className="btn primary full" onClick={()=>{setLoading(true);loadSubjects(user?.gradeId||"").then(setSubjects).catch(()=>setError("Could not load curriculum.")).finally(()=>setLoading(false));}}>{loading?"Loading curriculum…":"LOAD MY SUBJECTS"}</button>}
   <div className="quick-row"><button className="quick-card" onClick={()=>setStage("achievements")}><Trophy/> Achievements</button><button className="quick-card" onClick={()=>setStage("leaderboard")}><Sparkles/> Leaderboard</button></div>
  </>}
  {stage==="subject"&&<><Back onClick={back}/><p className="kicker">YOUR SUBJECT</p><h1>{subject?.name}</h1><p className="muted">Choose a lesson to begin.</p>{loading&&<p>Loading lessons…</p>}{lessons.map(l=><button className="lesson-row" key={l.id} onClick={()=>{setLesson(l);setStage("lesson");}}><BookOpen/><span><strong>{l.title}</strong><small>{l.chapterTitle||"Learning lesson"}</small></span><ChevronRight/></button>)}{!loading&&!lessons.length&&<div className="empty-state">No published lessons are available for this subject yet.</div>}</>}
  {stage==="lesson"&&lesson&&<><Back onClick={back}/><p className="kicker">{subject?.name} • LESSON</p><h1>{lesson.title}</h1>{lesson.chapterTitle&&<h3>{lesson.chapterTitle}</h3>}<div className="lesson-content">{(lesson.content||[]).map((b,i)=>b.type==="image"?<img key={i} src={b.url} alt={b.alt||"Lesson illustration"}/>:b.type==="heading"?<h2 key={i}>{b.text}</h2>:<p key={i}>{b.text}</p>)}</div><div className="control-row"><button className="btn ghost" onClick={()=>speak((lesson.content||[]).map(x=>x.text||"").join(". "))}><Volume2/> Read Aloud</button><button className="btn ghost" onClick={stopSpeak}><Square/> Stop</button></div><button className="btn primary full" onClick={()=>{setQuestion(0);setAnswers([]);setStage("activity");}}>MOVE TO ACTIVITY / QUIZ <ChevronRight/></button></>}
  {stage==="activity"&&lesson&&<><Back onClick={back}/><p className="kicker">ACTIVITY TIME</p><h1>{lesson.title} Quiz</h1><Quiz activityId={lesson.activityId||""} question={question} setQuestion={setQuestion} answer={answer} setAnswer={setAnswer} answers={answers} setAnswers={setAnswers} onFinish={finishQuiz} busy={loading}/></>}
  {stage==="results"&&<><p className="kicker">WELL DONE!</p><h1>Quiz complete 🎉</h1><div className="result-card glass"><div className="result-score">{result?.score??0}/{result?.total??0}</div><p>Points earned: ⭐ {result?.points??0}</p></div><button className="btn primary full" onClick={()=>setStage("home")}>RETURN TO LEARNING</button></>}
  {stage==="progress"&&<><Back onClick={back}/><h1>My Progress</h1><Gauge value={progress.percent}/><p className="center">{progress.completed} lessons completed of {progress.total} assigned.</p></>}
  {stage==="profile"&&<><Back onClick={back}/><h1>My Profile</h1><div className="glass profile-card"><div className="avatar">🦁</div><h2>{user?.displayName}</h2><p>Student ID: {user?.studentId||"—"}</p><p>Registered class: {user?.gradeId||"—"}</p><p className="muted">Profile changes are managed through the school administrator in this release.</p></div></>}
  {stage==="achievements"&&<><Back onClick={back}/><h1>Achievements</h1><div className="empty-state">Your earned badges will appear here as you complete published learning activities.</div></>}
  {stage==="leaderboard"&&<><Back onClick={back}/><h1>Leaderboard</h1><Leaderboard/></>}
  {["help","settings"].includes(stage)&&<><Back onClick={back}/><h1>{stage==="help"?"Help & Support":"Settings"}</h1><div className="empty-state">{stage==="help"?"Please contact your academy administrator for account assistance.":"Account and privacy settings are managed securely by your academy."}</div></>}
  {error&&<div className="notice error">{error}</div>}
 </Page></StudentShell>;
}
function Quiz({activityId,question,setQuestion,answer,setAnswer,answers,setAnswers,onFinish,busy}:{activityId:string;question:number;setQuestion:(n:number)=>void;answer:string;setAnswer:(s:string)=>void;answers:string[];setAnswers:(a:string[])=>void;onFinish:()=>void;busy:boolean}){
 const [qs,setQs]=useState<Array<{id:string;prompt:string;options:string[]}>>([]);
 useEffect(()=>{if(!activityId||!db)return;getDocs(query(collection(db,"activities",activityId,"questions"),orderBy("order","asc"))).then(s=>setQs(s.docs.map(d=>({id:d.id,...d.data()} as {id:string;prompt:string;options:string[]})))).catch(()=>setQs([]));},[activityId]);
 if(!activityId)return <div className="empty-state">This lesson has no published quiz yet.</div>;
 if(!qs.length)return <div className="empty-state">No questions are available, or the activity is still loading.</div>;
 const q=qs[question];
 return <div className="quiz-card glass"><div className="quiz-progress">QUESTION {question+1} OF {qs.length}</div><div className="progress-track"><span style={{width:`${(question+1)/qs.length*100}%`}}/></div><h2>{q?.prompt}</h2>{(q?.options||[]).map((o,i)=><button key={i} className={`answer-option ${answer===o?"selected":""}`} onClick={()=>setAnswer(o)}>{o}</button>)}<div className="control-row"><button className="btn ghost" disabled={!question} onClick={()=>setQuestion(question-1)}>Previous</button>{question<qs.length-1?<button className="btn primary" disabled={!answer} onClick={()=>{const a=[...answers];a[question]=answer;setAnswers(a);setAnswer(a[question+1]||"");setQuestion(question+1);}}>Next</button>:<button className="btn primary" disabled={busy||!answer} onClick={()=>{const a=[...answers];a[question]=answer;setAnswers(a);onFinish();}}>{busy?"Checking…":"Submit Quiz"}</button>}</div></div>;
}
function Leaderboard(){const [rows,setRows]=useState<Array<{displayName:string;gradeId:string;points:number}>>([]);useEffect(()=>{if(!db)return;getDocs(query(collection(db,"leaderboard"),orderBy("points","desc"),limit(20))).then(s=>setRows(s.docs.map(d=>d.data() as {displayName:string;gradeId:string;points:number}))).catch(()=>{});},[]);return <div>{rows.map((r,i)=><div className="lesson-row" key={i}><b>#{i+1}</b><span>{r.displayName}<small>{r.gradeId}</small></span><strong>⭐ {r.points}</strong></div>)}{!rows.length&&<div className="empty-state">Leaderboard data will appear after students earn verified points.</div>}</div>}
