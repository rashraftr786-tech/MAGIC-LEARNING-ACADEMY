import { motion } from "framer-motion";
export default function Gauge({value,label="LEARNING PROGRESS"}:{value:number;label?:string}){
  const v=Math.max(0,Math.min(100,value));
  const angle=-90+(v/100)*180;
  return <div className="gauge-card glass">
    <div className="eyebrow">{label}</div>
    <svg viewBox="0 0 300 180" role="img" aria-label={`${v}% learning progress`} className="gauge">
      <defs><linearGradient id="arc" x1="0" x2="1"><stop offset="0" stopColor="#ffb547"/><stop offset=".48" stopColor="#a66bff"/><stop offset="1" stopColor="#25d6c4"/></linearGradient></defs>
      <path d="M 28 150 A 122 122 0 0 1 272 150" fill="none" stroke="#e9e4fa" strokeWidth="19" strokeLinecap="round"/>
      <path d="M 28 150 A 122 122 0 0 1 272 150" fill="none" stroke="url(#arc)" strokeWidth="19" strokeLinecap="round" pathLength="100" strokeDasharray={`${v} 100`}/>
      {Array.from({length:11},(_,i)=><line key={i} x1={150+Math.cos(Math.PI-i*Math.PI/10)*104} y1={150-Math.sin(Math.PI-i*Math.PI/10)*104} x2={150+Math.cos(Math.PI-i*Math.PI/10)*115} y2={150-Math.sin(Math.PI-i*Math.PI/10)*115} stroke="#75699a" strokeWidth="2"/>)}
      <motion.g animate={{rotate:angle}} initial={{rotate:-90}} transition={{type:"spring",stiffness:55,damping:12}} style={{transformOrigin:"150px 150px"}}>
        <path d="M150 150 L150 48" stroke="#322064" strokeWidth="5" strokeLinecap="round"/>
        <circle cx="150" cy="150" r="10" fill="#ffb547" stroke="white" strokeWidth="3"/>
      </motion.g>
    </svg>
    <div className="gauge-value">{v}%</div><div className="muted">{label==="LEARNING PROGRESS"?"Lessons completed":"Application loading"}</div>
  </div>;
}
