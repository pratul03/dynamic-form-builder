"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ClipboardList, FilePlus2, LogIn, LogOut, Languages, Layers3 } from "lucide-react";
import { useAuth, useLanguage } from "@/components/app-providers";
import { useToast } from "@/components/ui/ToastProvider";
import { Button } from "@/components/ui/button";
const navigation=[{href:"/",label:"Active Form",icon:ClipboardList},{href:"/submissions",label:"Submissions",icon:Layers3}];
export function AppShell({children}:{children:React.ReactNode}){
 const {username,role,signOut}=useAuth();const {language,toggle}=useLanguage();const toast=useToast();const pathname=usePathname();const router=useRouter();
 return <div className="min-h-screen bg-background text-foreground"><header className="topbar"><div className="topbar-inner"><Link href="/" className="brand"><span className="brand-mark"><FilePlus2 size={19}/></span><span>Dynamic Form<span className="brand-light"> Builder</span><small>FORM OPERATIONS</small></span></Link><nav className="main-nav" aria-label="Main navigation">{navigation.map(item=><Link className={pathname===item.href?"nav-link active":"nav-link"} key={item.href} href={item.href}><item.icon size={16}/>{item.label}</Link>)}{role==="ADMIN"&&<Link className={pathname.startsWith("/admin")?"nav-link active":"nav-link"} href="/admin/forms"><FilePlus2 size={16}/>Form Builder</Link>}</nav><div className="topbar-actions"><Button variant="outline" size="sm" onClick={toggle} aria-label="Change language"><Languages size={15}/>{language==="EN"?"বাংলা":"EN"}</Button>{username?<><span className="user-pill"><span className="user-dot"/>{username}<span className="role-label">{role}</span></span><Button variant="ghost" size="sm" onClick={()=>{signOut();toast.success("Signed out","You have been logged out.");router.push("/")}}><LogOut size={15}/>Sign out</Button></>:<Button variant="outline" size="sm" onClick={()=>router.push("/login")}><LogIn size={15}/>Log in</Button>}</div></div></header><main className="app-main">{children}</main><footer className="site-footer"><span>Formworks · Dynamic Form Builder</span><span>Structured input, clear outcomes.</span></footer></div>;
}
