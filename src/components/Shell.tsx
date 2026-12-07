import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, Menu, Settings, X } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../state/AuthContext";
export function Page({children}:{children:ReactNode}){return <motion.main className="page" initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-8}} transition={{duration:.2}}>{children}</motion.main>}
export function Back({onClick}:{onClick:()=>void}){return <button className="btn ghost back" onClick={onClick}><ArrowLeft size={18}/> BACK</button>}
export function StudentShell({children,onNavigate}:{children:ReactNode;onNavigate:(key:string)=>void}){
 const [open,setOpen]=useState(false); const {logout}=useAuth();
 const items=[["My Learning","learning"],["My Profile","profile"],["My Progress","progress"],["Achievements","achievements"],["Leaderboard","leaderboard"],["Help & Support","help"],["Settings","settings"]];
 return <><header className="topbar"><div className="brand-mini">🦁 MAGIC LEARNING</div><div className="top-actions"><button className="icon-btn" aria-label="Menu" onClick={()=>setOpen(true)}><Menu/></button></div></header>{children}
 {open&&<div className="drawer-shade" onClick={()=>setOpen(false)}><aside className="drawer glass" onClick={e=>e.stopPropagation()}><button className="icon-btn close" onClick={()=>setOpen(false)}><X/></button><h2>Academy Menu</h2>{items.map(([label,key])=><button className="drawer-item" key={key} onClick={()=>{setOpen(false);onNavigate(key)}}>{label}</button>)}<button className="drawer-item signout" onClick={logout}>Sign Out</button></aside></div>}</>;
}
