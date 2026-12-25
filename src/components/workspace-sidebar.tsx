"use client";
import Link from "next/link";
import { ArrowUpRight, Cloud, Compass, CloudSun, LogIn } from "lucide-react";
import { authClient } from "@/lib/auth-client";

type WorkspaceSidebarProps = { active: "overview" | "weather" | "markets" };
export function WorkspaceSidebar({ active }: WorkspaceSidebarProps) {
  const session = authClient.useSession();
  return <aside className="sidebar">
    <Link className="brand" href="/"><span className="brand-mark"><Cloud size={18}/></span>atmos<span className="brand-accent">x</span></Link>
    <div className="side-label">WORKSPACE</div>
    <Link className={`nav-link ${active === "overview" ? "active" : ""}`} href="/"><Compass size={17}/> Overview</Link>
    <Link className={`nav-link ${active === "weather" ? "active" : ""}`} href="/weather"><CloudSun size={17}/> World weather</Link>
    <Link className={`nav-link ${active === "markets" ? "active" : ""}`} href="/markets"><ArrowUpRight size={17}/> Markets</Link>
    <div className="sidebar-bottom">
      <div className="privacy-card"><Cloud size={16}/><div><b>Your workspace</b><span>Saved data is account scoped.</span></div></div>
      <Link className="user-chip" href={session.data?.user ? "/account" : "/sign-in"}>
        <span className="avatar">{session.data?.user?.name?.[0]?.toUpperCase() ?? <LogIn size={15}/>}</span>
        <span><b>{session.data?.user?.name ?? "Sign in"}</b><small>{session.data?.user ? "Personal account" : "Sync your workspace"}</small></span>
      </Link>
    </div>
  </aside>;
}
