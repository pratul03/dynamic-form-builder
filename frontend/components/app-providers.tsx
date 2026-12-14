"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { setTokenReader } from "@/lib/api";

type Role = "ADMIN" | "USER";
type AuthValue = { token: string | null; username: string | null; role: Role | null; signIn: (v:{token:string;username:string;role:Role})=>void; signOut:()=>void };
type Language = "EN" | "HI";
const AuthContext = createContext<AuthValue | null>(null);
const LanguageContext = createContext<{language:Language;toggle:()=>void}|null>(null);
export function AppProviders({children}:{children:React.ReactNode}) {
  const [auth, setAuth] = useState<{token:string|null;username:string|null;role:Role|null}>({token:null,username:null,role:null});
  const [language,setLanguage]=useState<Language>("EN");
  useEffect(()=>{ try { const saved=localStorage.getItem("form-builder-auth"); if(saved) setAuth(JSON.parse(saved)); const lang=localStorage.getItem("form-builder-language"); if(lang==="HI") setLanguage("HI"); } catch {} },[]);
  useEffect(()=>{ setTokenReader(()=>auth.token); },[auth.token]);
  const value=useMemo<AuthValue>(()=>({...auth,signIn:(v)=>{setAuth(v);localStorage.setItem("form-builder-auth",JSON.stringify(v));},signOut:()=>{setAuth({token:null,username:null,role:null});localStorage.removeItem("form-builder-auth");}}),[auth]);
  const langValue=useMemo(()=>({language,toggle:()=>setLanguage(current=>{const next=current==="EN"?"HI":"EN";localStorage.setItem("form-builder-language",next);return next;})}),[language]);
  return <AuthContext.Provider value={value}><LanguageContext.Provider value={langValue}>{children}</LanguageContext.Provider></AuthContext.Provider>;
}
export function useAuth(){const value=useContext(AuthContext);if(!value)throw new Error("useAuth must be used within AppProviders");return value;}
export function useLanguage(){const value=useContext(LanguageContext);if(!value)throw new Error("useLanguage must be used within AppProviders");return value;}
export function localized(primary:string|null|undefined, fallback:string|null|undefined, language:Language){return language==="HI"&&fallback?.trim()?fallback:primary||"";}
