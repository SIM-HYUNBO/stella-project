"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, LoaderCircle, Sparkles } from "lucide-react";
import RobotWelcomeArt from "./RobotWelcomeArt";
import { AppDestination, matchAppNavigation } from "@/lib/app-navigation";
import styles from "./AppNavigator.module.css";
export default function AppNavigator() {
  const router=useRouter();
  const [input,setInput]=useState("");
  const [pending,startTransition]=useTransition();
  const [message,setMessage]=useState("");
  const [choices,setChoices]=useState<AppDestination[]>([]);
  const open=(page:AppDestination)=>{setMessage(`${page.label} 여는 중…`);setChoices([]);startTransition(()=>router.push(page.href));};
  const submit=()=>{
    if(pending || !input.trim())return;
    const result=matchAppNavigation(input);
    if(result.kind==="target")open(result.page);
    else if(result.kind==="ambiguous"){setMessage("어느 페이지로 갈까? 하나만 골라 줘.");setChoices(result.pages);}
    else{setChoices([]);setMessage("찾는 페이지 이름을 적어 줘. 예: 친구 목록, P 상점, 내 프로필");}
  };
  return <section data-home-themed-section className={styles.navigator} aria-label="와기 길잡이">
    <div className={styles.heading}><span><Sparkles size={12} strokeWidth={1.7}/> WAGIE GUIDE</span><p>말해 봐, 어디로 갈까?</p></div>
    <form className={styles.pill} onSubmit={e=>{e.preventDefault();submit();}}>
      <span className={styles.robot} aria-hidden="true"><RobotWelcomeArt color="var(--palette-text, #38bdf8)" icon/></span>
      <label htmlFor="wagie-page-command" className="sr-only">열고 싶은 와기 페이지</label>
      <input id="wagie-page-command" autoComplete="off" value={input} maxLength={160} disabled={pending} onChange={e=>{setInput(e.target.value);setMessage("");setChoices([]);}} placeholder="P 상점 열어 줘" aria-describedby="wagie-page-status"/>
      <button type="submit" disabled={pending || !input.trim()} aria-label="입력한 페이지 열기">{pending?<LoaderCircle size={18} className="animate-spin motion-reduce:animate-none"/>:<ArrowUpRight size={20} strokeWidth={1.8}/>}</button>
    </form>
    <div className={styles.bottom}><span className={styles.hint}>와기 안에서, 원하는 곳으로.</span><div className={styles.shortcuts}>{[{label:"친구",text:"친구 목록"},{label:"P 상점",text:"P 상점"},{label:"내 방",text:"내 방"}].map(item=><button type="button" disabled={pending} key={item.text} onClick={()=>{const result=matchAppNavigation(item.text);if(result.kind==="target")open(result.page);}}>{item.label}<ArrowUpRight size={11}/></button>)}</div></div>
    <p id="wagie-page-status" role="status" className={styles.status}>{message}</p>
    {choices.length>0&&<div className={styles.choices}>{choices.map(page=><button type="button" key={page.href} disabled={pending} onClick={()=>open(page)}>{page.label}<ArrowUpRight size={13}/></button>)}</div>}
  </section>;
}
