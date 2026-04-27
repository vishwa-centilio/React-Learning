import React, {
  useState, useEffect, useContext, createContext, useCallback, useRef,
} from "react";
import {
  BrowserRouter, Routes, Route, Link, NavLink,
  useNavigate, useParams, useLocation,
} from "react-router-dom";
import emailjs from "@emailjs/browser";
import "./App.css";

declare global {
  interface Window {
    Razorpay: new (opts: Record<string, unknown>) => {
      open(): void; on(e: string, cb: (r: unknown) => void): void;
    };
  }
}

// ─── Config — replace with real keys to go live ───────────────────────────────
const EMAILJS = {
  serviceId:       "YOUR_SERVICE_ID",
  contactTemplate: "YOUR_CONTACT_TEMPLATE_ID",
  paymentTemplate: "YOUR_PAYMENT_TEMPLATE_ID",
  publicKey:       "YOUR_PUBLIC_KEY",
};
const RAZORPAY_KEY = "rzp_test_YOUR_KEY_HERE";

// Demo-mode flag: auto-detected from placeholder keys
const IS_DEMO = {
  emailjs:  EMAILJS.serviceId  === "YOUR_SERVICE_ID",
  razorpay: RAZORPAY_KEY       === "rzp_test_YOUR_KEY_HERE",
};

// ─── Types ────────────────────────────────────────────────────────────────────
interface Course {
  id: number; slug: string; title: string; subtitle: string;
  instructor: string; initials: string; level: string; duration: string;
  lessons: number; students: number; rating: number; price: number;
  category: string; grad: string; icon: string; tags: string[];
}
interface Plan {
  id: string; name: string; emoji: string; priceINR: number;
  priceDisplay: string; period: string; description: string;
  features: string[]; missing: string[]; cta: string; popular: boolean;
}
interface Member  { name: string; role: string; initials: string; color: string; bio: string; courses: number; }
interface Testimonial { name: string; role: string; company: string; initials: string; color: string; rating: number; text: string; }
interface AuthUser { name: string; email: string; plan: string; enrolled: number[]; }
type Lesson  = { name: string; duration: string; free?: boolean };
type Section = { title: string; lessons: Lesson[] };
type AccentColor = {
  id: string; label: string; swatch: string;
  l: { accent: string; hover: string; lt: string; bd: string };
  d: { accent: string; hover: string; lt: string; bd: string };
};

// ─── Accent colour presets ────────────────────────────────────────────────────
const ACCENT_COLORS: AccentColor[] = [
  { id:"purple", label:"Purple", swatch:"#7c3aed",
    l:{ accent:"#7c3aed",hover:"#6d28d9",lt:"rgba(124,58,237,.1)",  bd:"rgba(124,58,237,.3)" },
    d:{ accent:"#a78bfa",hover:"#c4b5fd",lt:"rgba(167,139,250,.1)", bd:"rgba(167,139,250,.3)" } },
  { id:"blue", label:"Blue", swatch:"#2563eb",
    l:{ accent:"#2563eb",hover:"#1d4ed8",lt:"rgba(37,99,235,.1)",   bd:"rgba(37,99,235,.3)"  },
    d:{ accent:"#60a5fa",hover:"#93c5fd",lt:"rgba(96,165,250,.1)",  bd:"rgba(96,165,250,.3)" } },
  { id:"green", label:"Green", swatch:"#059669",
    l:{ accent:"#059669",hover:"#047857",lt:"rgba(5,150,105,.1)",   bd:"rgba(5,150,105,.3)"  },
    d:{ accent:"#34d399",hover:"#6ee7b7",lt:"rgba(52,211,153,.1)",  bd:"rgba(52,211,153,.3)" } },
  { id:"orange", label:"Orange", swatch:"#ea580c",
    l:{ accent:"#ea580c",hover:"#c2410c",lt:"rgba(234,88,12,.1)",   bd:"rgba(234,88,12,.3)"  },
    d:{ accent:"#fb923c",hover:"#fdba74",lt:"rgba(251,146,60,.1)",  bd:"rgba(251,146,60,.3)" } },
  { id:"pink", label:"Pink", swatch:"#db2777",
    l:{ accent:"#db2777",hover:"#be185d",lt:"rgba(219,39,119,.1)",  bd:"rgba(219,39,119,.3)" },
    d:{ accent:"#f472b6",hover:"#f9a8d4",lt:"rgba(244,114,182,.1)", bd:"rgba(244,114,182,.3)"}},
  { id:"amber", label:"Amber", swatch:"#d97706",
    l:{ accent:"#d97706",hover:"#b45309",lt:"rgba(217,119,6,.1)",   bd:"rgba(217,119,6,.3)"  },
    d:{ accent:"#fbbf24",hover:"#fcd34d",lt:"rgba(251,191,36,.1)",  bd:"rgba(251,191,36,.3)" } },
];

// ─── Static data ──────────────────────────────────────────────────────────────
const COURSES: Course[] = [
  { id:1, slug:"react-fundamentals", title:"React Fundamentals", subtitle:"Build your first apps from scratch",
    instructor:"Alice Chen", initials:"AC", level:"Beginner", duration:"6h 30m", lessons:24, students:4231,
    rating:4.8, price:0, category:"React", grad:"grad-1", icon:"⚛", tags:["JSX","useState","useEffect","Props"] },
  { id:2, slug:"advanced-hooks", title:"Advanced Hooks", subtitle:"Deep-dive into hooks & custom patterns",
    instructor:"Bob Singh", initials:"BS", level:"Intermediate", duration:"4h 45m", lessons:18, students:2870,
    rating:4.9, price:499, category:"React", grad:"grad-2", icon:"🎣", tags:["useReducer","useContext","useMemo","Custom Hooks"] },
  { id:3, slug:"react-typescript", title:"React + TypeScript", subtitle:"Type-safe React from the ground up",
    instructor:"Carol Lee", initials:"CL", level:"Intermediate", duration:"5h 20m", lessons:21, students:3120,
    rating:4.7, price:799, category:"TypeScript", grad:"grad-3", icon:"🔷", tags:["Generics","Interfaces","Enums","Type Guards"] },
  { id:4, slug:"fullstack-react", title:"Full-Stack React", subtitle:"React + Node.js + PostgreSQL",
    instructor:"Dan Park", initials:"DP", level:"Advanced", duration:"9h 10m", lessons:38, students:1890,
    rating:4.8, price:1299, category:"Full Stack", grad:"grad-4", icon:"🚀", tags:["REST API","Auth","Prisma","Deployment"] },
  { id:5, slug:"react-performance", title:"React Performance", subtitle:"Measure, debug & optimise React apps",
    instructor:"Alice Chen", initials:"AC", level:"Advanced", duration:"3h 50m", lessons:15, students:1540,
    rating:4.9, price:599, category:"React", grad:"grad-5", icon:"⚡", tags:["Profiler","memo","Virtualisation","Code Splitting"] },
  { id:6, slug:"react-animations", title:"React Animations", subtitle:"Fluid UIs with Framer Motion & CSS",
    instructor:"Bob Singh", initials:"BS", level:"Intermediate", duration:"4h 00m", lessons:16, students:1210,
    rating:4.6, price:399, category:"React", grad:"grad-6", icon:"✨", tags:["CSS Transitions","Framer Motion","Spring","Gestures"] },
];

const CURRICULUM: Record<string, Section[]> = {
  "react-fundamentals": [
    { title:"Getting Started", lessons:[
      { name:"Welcome & course overview",          duration:"5 min",  free:true },
      { name:"Setting up Vite + React",            duration:"10 min", free:true },
      { name:"How React works (virtual DOM)",      duration:"15 min" }]},
    { title:"JSX & Components", lessons:[
      { name:"Writing your first JSX",             duration:"18 min" },
      { name:"Functional components",              duration:"15 min" },
      { name:"Props & default props",              duration:"20 min" },
      { name:"Children & composition",             duration:"14 min" }]},
    { title:"State & Events", lessons:[
      { name:"useState in depth",                  duration:"22 min" },
      { name:"Handling events",                    duration:"16 min" },
      { name:"Controlled inputs & forms",          duration:"18 min" }]},
    { title:"Effects & Data Fetching", lessons:[
      { name:"useEffect hook",                     duration:"25 min" },
      { name:"Fetching data from APIs",            duration:"22 min" },
      { name:"Cleanup & memory leaks",             duration:"18 min" }]},
    { title:"Final Project — Todo App", lessons:[
      { name:"Project planning",                   duration:"10 min" },
      { name:"Building the full UI",               duration:"35 min" },
      { name:"Deploying to Vercel",                duration:"12 min" }]},
  ],
  "advanced-hooks": [
    { title:"Hook Foundations", lessons:[
      { name:"Rules of hooks & mental model",      duration:"12 min", free:true },
      { name:"Custom hooks from scratch",          duration:"20 min", free:true }]},
    { title:"useReducer", lessons:[
      { name:"When to choose useReducer",          duration:"18 min" },
      { name:"Building a complex reducer",         duration:"22 min" },
      { name:"Combining with useContext",          duration:"20 min" }]},
    { title:"Performance Hooks", lessons:[
      { name:"useMemo — when it matters",          duration:"20 min" },
      { name:"useCallback patterns",               duration:"18 min" },
      { name:"React.memo vs useMemo",             duration:"15 min" }]},
    { title:"Custom Hooks Library", lessons:[
      { name:"Building useFetch",                  duration:"25 min" },
      { name:"Building useLocalStorage",           duration:"20 min" },
      { name:"Building useDebounce",               duration:"15 min" },
      { name:"Publishing to npm",                  duration:"18 min" }]},
  ],
  "react-typescript": [
    { title:"TypeScript Basics for React", lessons:[
      { name:"Why TypeScript in React?",           duration:"10 min", free:true },
      { name:"Types, interfaces & generics",       duration:"22 min", free:true }]},
    { title:"Typing Components", lessons:[
      { name:"Prop types & default props",         duration:"20 min" },
      { name:"children prop & ReactNode",          duration:"15 min" },
      { name:"Event handler types",                duration:"18 min" },
      { name:"forwardRef with TypeScript",         duration:"20 min" }]},
    { title:"Hooks & TypeScript", lessons:[
      { name:"useState with complex types",        duration:"18 min" },
      { name:"useReducer & discriminated unions",  duration:"25 min" },
      { name:"Generic custom hooks",               duration:"20 min" }]},
    { title:"Advanced Patterns", lessons:[
      { name:"Utility types (Pick, Omit, etc.)",   duration:"18 min" },
      { name:"Type guards in practice",            duration:"20 min" },
      { name:"Strict mode & best practices",       duration:"15 min" }]},
    { title:"Project — Type-safe API Layer", lessons:[
      { name:"Typing API responses",               duration:"20 min" },
      { name:"Error handling with types",          duration:"18 min" },
      { name:"Putting it all together",            duration:"30 min" }]},
  ],
};

function generateCurriculum(c: Course): Section[] {
  return [
    { title:"Introduction", lessons:[
      { name:`Welcome to ${c.title}`,              duration:"8 min",  free:true },
      { name:"Course setup & prerequisites",       duration:"12 min", free:true }]},
    { title:`Core ${c.tags[0]} Concepts`, lessons:[
      { name:`Understanding ${c.tags[0]}`,         duration:"20 min" },
      { name:`Working with ${c.tags[1]||"Data"}`,  duration:"22 min" },
      { name:"Best practices & patterns",          duration:"18 min" }]},
    { title:"Building Projects", lessons:[
      { name:"Project planning",                   duration:"12 min" },
      { name:"Implementation walkthrough",         duration:"40 min" },
      { name:"Testing & debugging",                duration:"20 min" }]},
    { title:`Advanced ${c.tags[2]||"Topics"}`, lessons:[
      { name:"Performance considerations",         duration:"18 min" },
      { name:"Real-world scenarios",               duration:"25 min" },
      { name:"Common pitfalls to avoid",           duration:"14 min" }]},
    { title:"Final Project", lessons:[
      { name:"Project overview",                   duration:"8 min"  },
      { name:"Building the solution",              duration:"45 min" },
      { name:"Deployment & next steps",            duration:"15 min" }]},
  ];
}

const PLANS: Plan[] = [
  { id:"starter", name:"Starter", emoji:"🌱", priceINR:0, priceDisplay:"Free", period:"forever",
    description:"Perfect for beginners exploring React",
    features:["2 free courses","Community Discord","Monthly live Q&A","Completion certificates"],
    missing:["Pro courses","Source code downloads","1-on-1 mentorship","Priority support"],
    cta:"Start Free", popular:false },
  { id:"pro", name:"Pro", emoji:"⚡", priceINR:999, priceDisplay:"₹999", period:"/month",
    description:"For developers serious about mastering React",
    features:["All 50+ courses","Download source code","Completion certificates","Discord community","Monthly live sessions","Priority email support"],
    missing:["1-on-1 mentorship"], cta:"Go Pro", popular:true },
  { id:"team", name:"Team", emoji:"🚀", priceINR:2999, priceDisplay:"₹2,999", period:"/month",
    description:"Scale React learning across your entire team",
    features:["Everything in Pro","Up to 10 team seats","Team progress dashboard","Monthly 1-on-1 mentorship","Custom learning paths","Bulk invoice & billing"],
    missing:[], cta:"Start Team Trial", popular:false },
];

const TEAM: Member[] = [
  { name:"Alice Chen",  role:"Founder & Lead Instructor", initials:"AC", color:"grad-1", bio:"Ex-Meta frontend engineer. Teaching React since 2018.", courses:12 },
  { name:"Bob Singh",   role:"Curriculum Designer",       initials:"BS", color:"grad-2", bio:"Built 3 React SaaS products. Loves clean DX.",           courses:8  },
  { name:"Carol Lee",   role:"Full-Stack Instructor",     initials:"CL", color:"grad-3", bio:"TypeScript advocate. Open-source React contributor.",    courses:10 },
  { name:"Dan Park",    role:"DevOps & Deployment",       initials:"DP", color:"grad-4", bio:"Cloud-native engineer. Docker, CI/CD, AWS fanatic.",      courses:6  },
];

const TESTIMONIALS: Testimonial[] = [
  { name:"Sarah M.", role:"Junior Frontend Dev", company:"Stripe",   initials:"SM", color:"grad-1", rating:5,
    text:"DevForge took me from zero React knowledge to landing my first frontend job in 4 months. The quality is unmatched." },
  { name:"Raj K.",   role:"Full Stack Dev",      company:"Razorpay", initials:"RK", color:"grad-2", rating:5,
    text:"The advanced hooks course changed how I write React forever. I've recommended DevForge to my entire team." },
  { name:"Emily W.", role:"Senior Engineer",     company:"Vercel",   initials:"EW", color:"grad-3", rating:5,
    text:"Finally a React course that goes deep. The TypeScript section alone was worth the Pro subscription." },
];

// ══════════════════════════════════════════════════════════════════════════════
// CONTEXTS
// ══════════════════════════════════════════════════════════════════════════════

type Theme = "light"|"dark";
const ThemeCtx = createContext<{
  theme: Theme; colorId: string;
  toggleTheme: () => void; setColor: (id: string) => void;
}>({ theme:"light", colorId:"purple", toggleTheme:()=>{}, setColor:()=>{} });

function applyAccentVars(colorId: string, theme: Theme) {
  const c = ACCENT_COLORS.find(a => a.id === colorId) ?? ACCENT_COLORS[0];
  const v = theme === "dark" ? c.d : c.l;
  const r = document.documentElement;
  r.style.setProperty("--accent",    v.accent);
  r.style.setProperty("--accent-h",  v.hover);
  r.style.setProperty("--accent-lt", v.lt);
  r.style.setProperty("--accent-bd", v.bd);
}

function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme,   setTheme]   = useState<Theme>(() => (localStorage.getItem("df_theme") as Theme|null) ?? (window.matchMedia("(prefers-color-scheme:dark)").matches ? "dark":"light"));
  const [colorId, setColorId] = useState(() => localStorage.getItem("df_color") ?? "purple");
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("df_theme", theme);
    applyAccentVars(colorId, theme);
  }, [theme, colorId]);
  const toggleTheme = useCallback(() => setTheme(t => t === "dark" ? "light":"dark"), []);
  const setColor    = useCallback((id: string) => { setColorId(id); localStorage.setItem("df_color", id); }, []);
  return <ThemeCtx.Provider value={{ theme, colorId, toggleTheme, setColor }}>{children}</ThemeCtx.Provider>;
}

type ToastType = "success"|"error"|"info";
interface Toast { id: number; msg: string; type: ToastType; }
const ToastCtx = createContext<{ show:(msg:string,type?:ToastType)=>void }>({ show:()=>{} });
function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(0);
  const show = useCallback((msg: string, type: ToastType = "info") => {
    const id = ++next.current;
    setToasts(p => [...p,{id,msg,type}]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 3500);
  }, []);
  return (
    <ToastCtx.Provider value={{ show }}>
      {children}
      <div className="toast-stack">
        {toasts.map(t => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            <span className="toast-icon">{t.type==="success"?"✓":t.type==="error"?"✕":"i"}</span>
            {t.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

const AuthCtx = createContext<{
  user: AuthUser|null;
  login:(n:string,e:string)=>void; logout:()=>void; enroll:(id:number)=>void;
}>({ user:null, login:()=>{}, logout:()=>{}, enroll:()=>{} });
function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser|null>(() => { const s=sessionStorage.getItem("df_user"); return s?JSON.parse(s):null; });
  const login   = useCallback((name:string,email:string) => { const u:AuthUser={name,email,plan:"starter",enrolled:[1]}; setUser(u); sessionStorage.setItem("df_user",JSON.stringify(u)); },[]);
  const logout  = useCallback(() => { setUser(null); sessionStorage.removeItem("df_user"); },[]);
  const enroll  = useCallback((courseId:number) => setUser(prev => { if(!prev)return prev; const u={...prev,enrolled:[...new Set([...prev.enrolled,courseId])]}; sessionStorage.setItem("df_user",JSON.stringify(u)); return u; }),[]);
  return <AuthCtx.Provider value={{ user,login,logout,enroll }}>{children}</AuthCtx.Provider>;
}

const WishlistCtx = createContext<{ wishlist:Set<number>; toggle:(id:number)=>void }>({ wishlist:new Set(), toggle:()=>{} });
function WishlistProvider({ children }: { children: React.ReactNode }) {
  const [wishlist, setWishlist] = useState<Set<number>>(() => { const s=localStorage.getItem("df_wl"); return s?new Set(JSON.parse(s)):new Set(); });
  const toggle = useCallback((id:number) => setWishlist(prev => { const n=new Set(prev); n.has(id)?n.delete(id):n.add(id); localStorage.setItem("df_wl",JSON.stringify([...n])); return n; }),[]);
  return <WishlistCtx.Provider value={{ wishlist,toggle }}>{children}</WishlistCtx.Provider>;
}

// ══════════════════════════════════════════════════════════════════════════════
// HOOKS
// ══════════════════════════════════════════════════════════════════════════════
function usePageTitle(t: string) { useEffect(() => { document.title=`${t} · DevForge`; },[t]); }
function useScrollTop() { const {pathname}=useLocation(); useEffect(()=>window.scrollTo(0,0),[pathname]); }
function useCountUp(target: number, duration=1800) {
  const [val,setVal]=useState(0);
  const el=useRef<HTMLSpanElement>(null);
  useEffect(()=>{
    const ob=new IntersectionObserver(([e])=>{ if(!e.isIntersecting)return; ob.disconnect();
      let cur=0; const step=target/(duration/16);
      const id=setInterval(()=>{ cur+=step; if(cur>=target){setVal(target);clearInterval(id);}else setVal(Math.round(cur)); },16);
    },{threshold:0.1});
    if(el.current)ob.observe(el.current);
    return()=>ob.disconnect();
  },[target,duration]);
  return {val,ref:el};
}

// ══════════════════════════════════════════════════════════════════════════════
// SHARED UI COMPONENTS
// ══════════════════════════════════════════════════════════════════════════════
function Logo({ size=36 }:{size?:number}) {
  const w=size*(168/44);
  return (
    <svg width={w} height={size} viewBox="0 0 168 44" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="lg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#7c3aed"/><stop offset="100%" stopColor="#3b82f6"/>
      </linearGradient></defs>
      <rect x="0" y="2" width="40" height="40" rx="10" fill="url(#lg)"/>
      <path d="M9 15 L5 22 L9 29" stroke="white" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M31 15 L35 22 L31 29" stroke="white" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
      <line x1="15" y1="13" x2="25" y2="31" stroke="rgba(255,255,255,0.7)" strokeWidth="2.4" strokeLinecap="round"/>
      <text x="50" y="29" fontFamily="-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif" fontWeight="800" fontSize="20" fill="currentColor" letterSpacing="-0.6">DevForge</text>
    </svg>
  );
}

function Badge({ children,variant="accent" }:{ children:React.ReactNode; variant?:string }) {
  return <span className={`badge badge-${variant}`}>{children}</span>;
}
function Stars({ n }:{ n:number }) { return <span className="stars">{"★".repeat(n)}{"☆".repeat(5-n)}</span>; }
function Avatar({ initials,colorClass,size="md" }:{ initials:string; colorClass:string; size?:"sm"|"md"|"lg" }) {
  return <div className={`avatar avatar-${size} ${colorClass}`}>{initials}</div>;
}
function Skeleton({ w="100%",h="1rem" }:{ w?:string; h?:string }) {
  return <span className="skeleton" style={{ width:w,height:h,display:"block",borderRadius:6 }}/>;
}
function StatCounter({ value,suffix="",label }:{ value:number; suffix?:string; label:string }) {
  const {val,ref}=useCountUp(value);
  return <div className="stat-item"><strong><span ref={ref}>{val.toLocaleString()}</span>{suffix}</strong><span>{label}</span></div>;
}

function CodePreview() {
  return (
    <div className="code-preview">
      <div className="cp-bar">
        <span className="cp-dot" style={{background:"#ff5f56"}}/><span className="cp-dot" style={{background:"#ffbd2e"}}/><span className="cp-dot" style={{background:"#27c93f"}}/>
        <span className="cp-title">Counter.tsx</span>
      </div>
      <pre className="cp-body"><code>
{`function `}<span className="cp-fn">Counter</span>{`() {
  const [`}<span className="cp-var">count</span>{`, setCount] =
    useState(0);

  return (
    `}<span className="cp-tag">{"<button"}</span>{` `}<span className="cp-attr">onClick</span>{`=
      {() => setCount(n => n+1)}>`}
{`      Clicked `}<span className="cp-brace">{"{"}</span><span className="cp-var">count</span><span className="cp-brace">{"}"}</span>{` times
    `}<span className="cp-tag">{"</button>"}</span>{`
  );
}`}
      </code></pre>
    </div>
  );
}

function ScrollToTop() {
  const [vis, setVis] = useState(false);
  useEffect(() => { const h=()=>setVis(window.scrollY>500); window.addEventListener("scroll",h); return()=>window.removeEventListener("scroll",h); },[]);
  if (!vis) return null;
  return <button className="scroll-top" onClick={()=>window.scrollTo({top:0,behavior:"smooth"})} aria-label="Back to top">↑</button>;
}

// ─── Theme colour picker ──────────────────────────────────────────────────────
function ColorPicker() {
  const { colorId, setColor } = useContext(ThemeCtx);
  const { show } = useContext(ToastCtx);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h=(e:MouseEvent)=>{ if(ref.current&&!ref.current.contains(e.target as Node))setOpen(false); };
    document.addEventListener("mousedown",h);
    return()=>document.removeEventListener("mousedown",h);
  },[]);
  return (
    <div ref={ref} className="cp-wrap">
      <button className="icon-btn" onClick={()=>setOpen(o=>!o)} title="Theme colour" aria-label="Change theme colour">🎨</button>
      {open && (
        <div className="cp-panel">
          <p>Accent colour</p>
          <div className="cp-swatches">
            {ACCENT_COLORS.map(c => (
              <button key={c.id} className={`cp-swatch ${colorId===c.id?"active":""}`}
                style={{background:c.swatch}} title={c.label}
                onClick={()=>{ setColor(c.id); show(`Theme: ${c.label}`,"info"); setOpen(false); }}/>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Mock Razorpay modal (works with placeholder key — demo mode) ──────────────
interface RzpProps { amountINR:number; displayPrice:string; description:string; user:AuthUser; onSuccess:(id:string)=>void; onClose:()=>void; }
function MockRazorpayModal({ amountINR, displayPrice, description, user, onSuccess, onClose }:RzpProps) {
  const [tab,  setTab]  = useState<"upi"|"card"|"nb">("upi");
  const [upi,  setUpi]  = useState("");
  const [card, setCard] = useState({ number:"", expiry:"", cvv:"", name:"" });
  const [bank, setBank] = useState("");
  const [paying, setPaying] = useState(false);
  const [paid,   setPaid]   = useState(false);
  const [payId,  setPayId]  = useState("");

  const handlePay = async () => {
    setPaying(true);
    await new Promise(r=>setTimeout(r,1800));
    const id = `pay_DEMO${Math.random().toString(36).slice(2,12).toUpperCase()}`;
    setPayId(id); setPaid(true);
    setTimeout(()=>onSuccess(id), 1400);
  };

  const fmtCard = (v:string) => v.replace(/\D/g,"").replace(/(.{4})/g,"$1 ").trim().slice(0,19);
  const fmtExp  = (v:string) => { const c=v.replace(/\D/g,""); return c.length>=2?`${c.slice(0,2)} / ${c.slice(2,4)}`:c; };

  return (
    <div className="rzp-overlay" onClick={onClose}>
      <div className="rzp-modal" onClick={e=>e.stopPropagation()}>
        {paid ? (
          <div className="rzp-success">
            <div className="rzp-success-ring"><div className="rzp-success-check">✓</div></div>
            <h3>Payment Successful!</h3>
            <p>{displayPrice} paid for <strong>{description}</strong></p>
            <p className="rzp-payid">ID: {payId}</p>
          </div>
        ) : (
          <>
            <div className="rzp-header">
              <div className="rzp-header-left">
                <div className="rzp-brand-icon">⚛</div>
                <div><strong>DevForge Academy</strong><span>{description}</span></div>
              </div>
              <div className="rzp-header-right">
                <strong>{displayPrice}</strong>
                <button className="rzp-close" onClick={onClose}>✕</button>
              </div>
            </div>

            <div className="rzp-tabs">
              {(["upi","card","nb"] as const).map(t => (
                <button key={t} className={tab===t?"active":""} onClick={()=>setTab(t)}>
                  {t==="upi"?"UPI":t==="card"?"Card":"Net Banking"}
                </button>
              ))}
            </div>

            <div className="rzp-body">
              {tab==="upi" && (
                <div className="rzp-upi">
                  <div className="form-group">
                    <label>UPI ID</label>
                    <input type="text" placeholder="yourname@upi" value={upi} onChange={e=>setUpi(e.target.value)}/>
                  </div>
                  <div className="rzp-or"><span>OR pay with app</span></div>
                  <div className="rzp-apps">
                    {[["G Pay","#4285f4","G"],["PhonePe","#5f259f","P"],["Paytm","#00baf2","₹"],["BHIM","#00a0e3","B"]].map(([n,bg,ic])=>(
                      <button key={n} className="rzp-app" onClick={()=>setUpi(`demo@${(n as string).toLowerCase().replace(" ","")}`)}>
                        <span style={{background:bg as string}}>{ic}</span>{n}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {tab==="card" && (
                <div className="rzp-card-form">
                  <div className="form-group">
                    <label>Card number</label>
                    <input type="text" placeholder="1234  5678  9012  3456" value={card.number} onChange={e=>setCard({...card,number:fmtCard(e.target.value)})}/>
                  </div>
                  <div className="form-row">
                    <div className="form-group"><label>Expiry</label><input type="text" placeholder="MM / YY" maxLength={7} value={card.expiry} onChange={e=>setCard({...card,expiry:fmtExp(e.target.value)})}/></div>
                    <div className="form-group"><label>CVV</label><input type="password" placeholder="•••" maxLength={4} value={card.cvv} onChange={e=>setCard({...card,cvv:e.target.value})}/></div>
                  </div>
                  <div className="form-group">
                    <label>Name on card</label>
                    <input type="text" placeholder={user.name} value={card.name} onChange={e=>setCard({...card,name:e.target.value})}/>
                  </div>
                </div>
              )}
              {tab==="nb" && (
                <div className="rzp-nb">
                  <p className="rzp-nb-label">Popular banks</p>
                  <div className="rzp-banks">
                    {["SBI","HDFC","ICICI","Axis","Kotak","Yes Bank"].map(b=>(
                      <button key={b} className={`rzp-bank ${bank===b?"sel":""}`} onClick={()=>setBank(b)}>
                        <span className="bank-abbr">{b.slice(0,2)}</span>{b}
                      </button>
                    ))}
                  </div>
                  <div className="form-group" style={{marginTop:"1rem"}}>
                    <label>Other banks</label>
                    <select value={bank} onChange={e=>setBank(e.target.value)}>
                      <option value="">Select bank</option>
                      {["Punjab National Bank","Bank of Baroda","Canara Bank","Union Bank","Indian Bank"].map(b=><option key={b} value={b}>{b}</option>)}
                    </select>
                  </div>
                </div>
              )}
            </div>

            <div className="rzp-footer">
              {IS_DEMO.razorpay && <p className="rzp-demo-note">🔧 Demo mode — no real payment processed</p>}
              <button className={`btn btn-primary full-width rzp-pay-btn ${paying?"loading":""}`} onClick={handlePay} disabled={paying}>
                {paying?"Processing payment…":`Pay ${displayPrice}`}
              </button>
              <div className="rzp-secure"><span>🔒</span> Secured by <strong>Razorpay</strong></div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Enroll success modal ──────────────────────────────────────────────────────
function EnrollModal({ course, onClose }:{ course:Course; onClose:()=>void }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={e=>e.stopPropagation()}>
        <div className={`em-banner ${course.grad}`}><span>{course.icon}</span></div>
        <div className="em-body">
          <div className="em-check">✓</div>
          <h2>You're enrolled!</h2>
          <p>You now have full access to <strong>{course.title}</strong>. Start learning right away.</p>
          <Link to="/dashboard" className="btn btn-primary full-width" onClick={onClose}>Go to Dashboard →</Link>
        </div>
      </div>
    </div>
  );
}

// ── Course card ───────────────────────────────────────────────────────────────
function CourseCard({ c }:{ c:Course }) {
  const { wishlist,toggle } = useContext(WishlistCtx);
  const { show } = useContext(ToastCtx);
  const isHot = c.students>3000 || c.rating>=4.9;
  return (
    <div className="course-card">
      <div className={`course-thumb ${c.grad}`}>
        <span className="course-icon">{c.icon}</span>
        <div className="course-thumb-badges">
          {c.price===0 && <Badge variant="success">Free</Badge>}
          {isHot && <Badge variant="hot">🔥 Hot</Badge>}
        </div>
        <button className={`wishlist-btn ${wishlist.has(c.id)?"saved":""}`}
          onClick={e=>{ e.preventDefault(); toggle(c.id); show(wishlist.has(c.id)?`Removed from wishlist`:`${c.title} saved!`, wishlist.has(c.id)?"info":"success"); }}>
          {wishlist.has(c.id)?"♥":"♡"}
        </button>
      </div>
      <div className="course-body">
        <div className="course-meta"><Badge variant="soft">{c.category}</Badge><span className="course-level">{c.level}</span></div>
        <h3 className="course-title">{c.title}</h3>
        <p className="course-sub">{c.subtitle}</p>
        <div className="course-instructor"><Avatar initials={c.initials} colorClass={c.grad} size="sm"/><span>{c.instructor}</span></div>
        <div className="course-stats">
          <span><Stars n={Math.floor(c.rating)}/> <strong>{c.rating}</strong></span>
          <span>{c.students.toLocaleString()} students</span>
          <span>{c.lessons} lessons · {c.duration}</span>
        </div>
        <div className="course-footer">
          <span className="course-price">{c.price===0?"Free":`₹${c.price.toLocaleString()}`}</span>
          <Link to={`/courses/${c.slug}`} className="btn btn-sm btn-primary">Enroll →</Link>
        </div>
      </div>
    </div>
  );
}

// ── Pricing card ──────────────────────────────────────────────────────────────
function PricingCard({ plan }:{ plan:Plan }) {
  const { show }  = useContext(ToastCtx);
  const { user }  = useContext(AuthCtx);
  const navigate  = useNavigate();
  const [showRzp, setShowRzp] = useState(false);

  const handlePay = () => {
    if (!user)           { navigate("/login"); return; }
    if (plan.priceINR===0){ show("You're already on the free plan!","info"); return; }
    if (IS_DEMO.razorpay){ setShowRzp(true); return; }
    const rzp = new window.Razorpay({
      key: RAZORPAY_KEY, amount: plan.priceINR*100, currency:"INR",
      name:"DevForge Academy", description:`${plan.name} Plan`,
      prefill:{ name:user.name, email:user.email }, theme:{ color:"#7c3aed" },
      handler:(res:unknown)=>{
        const r=res as {razorpay_payment_id:string};
        show(`🎉 Payment successful! ID: ${r.razorpay_payment_id}`,"success");
        if(!IS_DEMO.emailjs) emailjs.send(EMAILJS.serviceId,EMAILJS.paymentTemplate,{ to_name:user.name,to_email:user.email,plan:plan.name,amount:plan.priceDisplay,payment_id:r.razorpay_payment_id },EMAILJS.publicKey).catch(()=>{});
      },
      modal:{ ondismiss:()=>show("Payment cancelled","info") },
    });
    rzp.on("payment.failed",()=>show("Payment failed. Please try again.","error"));
    rzp.open();
  };

  const onRzpSuccess = (payId:string) => {
    setShowRzp(false);
    show(`🎉 Subscribed to ${plan.name}! ID: ${payId}`,"success");
    if(!IS_DEMO.emailjs) emailjs.send(EMAILJS.serviceId,EMAILJS.paymentTemplate,{ to_name:user?.name,to_email:user?.email,plan:plan.name,amount:plan.priceDisplay,payment_id:payId },EMAILJS.publicKey).catch(()=>{});
  };

  return (
    <>
      <div className={`pricing-card ${plan.popular?"pricing-popular":""}`}>
        {plan.popular && <div className="popular-label">Most Popular</div>}
        <div className="pricing-header">
          <span className="pricing-emoji">{plan.emoji}</span>
          <h3>{plan.name}</h3>
          <p className="pricing-desc">{plan.description}</p>
          <div className="pricing-price"><span className="price-main">{plan.priceDisplay}</span><span className="price-period">{plan.period}</span></div>
        </div>
        <ul className="pricing-features">
          {plan.features.map(f=><li key={f} className="feat-yes"><span>✓</span>{f}</li>)}
          {plan.missing.map(f=><li key={f} className="feat-no"><span>✕</span>{f}</li>)}
        </ul>
        <button className={`btn full-width ${plan.popular?"btn-primary":"btn-outline"}`} onClick={handlePay}>{plan.cta}</button>
      </div>
      {showRzp && user && <MockRazorpayModal amountINR={plan.priceINR} displayPrice={plan.priceDisplay} description={`${plan.name} Plan`} user={user} onSuccess={onRzpSuccess} onClose={()=>setShowRzp(false)}/>}
    </>
  );
}

function TestimonialCard({ t }:{ t:Testimonial }) {
  return (
    <div className="testimonial-card">
      <Stars n={t.rating}/>
      <p className="testimonial-text">"{t.text}"</p>
      <div className="testimonial-author"><Avatar initials={t.initials} colorClass={t.color} size="sm"/><div><strong>{t.name}</strong><span>{t.role} · {t.company}</span></div></div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// LAYOUT
// ══════════════════════════════════════════════════════════════════════════════
function Navbar() {
  const [open, setOpen] = useState(false);
  const { theme, toggleTheme } = useContext(ThemeCtx);
  const { user, logout }       = useContext(AuthCtx);
  const { show }               = useContext(ToastCtx);
  const { wishlist }           = useContext(WishlistCtx);
  const { pathname }           = useLocation();
  useEffect(()=>setOpen(false),[pathname]);

  return (
    <header className="navbar">
      <Link to="/" className="navbar-logo"><Logo size={32}/></Link>
      <nav className={`nav-links ${open?"open":""}`}>
        <NavLink to="/" end>Home</NavLink>
        <NavLink to="/courses">Courses</NavLink>
        <NavLink to="/pricing">Pricing</NavLink>
        <NavLink to="/about">About</NavLink>
        <NavLink to="/contact">Contact</NavLink>
        {user && <NavLink to="/dashboard">Dashboard</NavLink>}
      </nav>
      <div className="navbar-end">
        <button className="icon-btn" onClick={toggleTheme} title="Toggle theme">{theme==="dark"?"☀":"☾"}</button>
        <ColorPicker/>
        <Link to="/wishlist" className="icon-btn wishlist-nav-btn" title="Wishlist">
          ♥{wishlist.size>0&&<span className="wl-badge">{wishlist.size}</span>}
        </Link>
        {user ? (
          <div className="nav-user">
            <Avatar initials={user.name.slice(0,2).toUpperCase()} colorClass="grad-1" size="sm"/>
            <button className="btn btn-ghost btn-sm" onClick={()=>{ logout(); show("Signed out","info"); }}>Sign out</button>
          </div>
        ) : <Link to="/login" className="btn btn-primary btn-sm">Sign In</Link>}
        <button className={`hamburger ${open?"open":""}`} onClick={()=>setOpen(o=>!o)} aria-label="Menu"><span/><span/><span/></button>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand"><Logo size={28}/><p>Master React. Ship faster.</p></div>
        <div className="footer-links">
          <div><strong>Learn</strong><Link to="/courses">Courses</Link><Link to="/pricing">Pricing</Link></div>
          <div><strong>Company</strong><Link to="/about">About</Link><Link to="/contact">Contact</Link></div>
          <div><strong>Account</strong><Link to="/login">Sign In</Link><Link to="/dashboard">Dashboard</Link></div>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} DevForge Academy. All rights reserved.</span>
        <span>Built with ⚛ React · Vite · TypeScript</span>
      </div>
    </footer>
  );
}

function PageTransition({ children }:{ children:React.ReactNode }) {
  const { pathname } = useLocation();
  const [vis, setVis] = useState(false);
  useScrollTop();
  useEffect(()=>{ setVis(false); const t=setTimeout(()=>setVis(true),30); return()=>clearTimeout(t); },[pathname]);
  return <div className={`page-fade ${vis?"in":""}`}>{children}</div>;
}

// ══════════════════════════════════════════════════════════════════════════════
// PAGES
// ══════════════════════════════════════════════════════════════════════════════

function Home() {
  usePageTitle("Home");
  const { show } = useContext(ToastCtx);
  const [email, setEmail] = useState("");
  const [subbed, setSubbed] = useState(false);

  return (
    <main>
      <section className="hero">
        <div className="hero-text">
          <Badge variant="accent">🎓 50,000+ developers enrolled</Badge>
          <h1>Ship Faster.<br/><span className="gradient-text">Build Better React.</span></h1>
          <p>Project-based courses that take you from React basics to production-grade full-stack apps — with real code, real patterns, real mentorship.</p>
          <div className="hero-cta">
            <Link to="/courses" className="btn btn-primary btn-lg">Browse Courses</Link>
            <Link to="/pricing" className="btn btn-ghost btn-lg">View Pricing</Link>
          </div>
          <div className="hero-stats">
            <StatCounter value={50000} suffix="+" label="Students"/>
            <StatCounter value={50} suffix="+" label="Courses"/>
            <StatCounter value={4} suffix=".9★" label="Avg Rating"/>
            <StatCounter value={95} suffix="%" label="Satisfaction"/>
          </div>
        </div>
        <div className="hero-visual"><CodePreview/></div>
      </section>

      <section className="section">
        <div className="section-header"><h2>Featured Courses</h2><Link to="/courses" className="link-arrow">View all →</Link></div>
        <div className="course-grid">{COURSES.slice(0,3).map(c=><CourseCard key={c.id} c={c}/>)}</div>
      </section>

      <section className="section section-alt">
        <h2 className="section-title">Why developers choose DevForge</h2>
        <div className="why-grid">
          {[
            { icon:"🎯", title:"Project-based learning",  desc:"Every course is built around real projects you can add to your portfolio." },
            { icon:"⚡", title:"Always up-to-date",       desc:"Courses updated with every major React release — no outdated content ever." },
            { icon:"🧑‍🏫", title:"Expert instructors",      desc:"Learn from engineers who've built React apps at Stripe, Meta, and Vercel." },
            { icon:"💬", title:"Active community",        desc:"Join 50,000+ developers in our Discord to get unstuck and grow together." },
            { icon:"📜", title:"Certificates",            desc:"Earn shareable certificates recognised by top tech companies worldwide." },
            { icon:"♾️", title:"Lifetime access",         desc:"Buy once, access forever — including all future updates to the course." },
          ].map(f=>(
            <div className="why-card" key={f.title}><span className="why-icon">{f.icon}</span><h3>{f.title}</h3><p>{f.desc}</p></div>
          ))}
        </div>
      </section>

      <section className="section">
        <h2 className="section-title">What our students say</h2>
        <div className="testimonials-grid">{TESTIMONIALS.map(t=><TestimonialCard key={t.name} t={t}/>)}</div>
      </section>

      <section className="newsletter-section">
        <div className="newsletter-inner">
          <div className="nl-text">
            <h2>Stay ahead with free React tips</h2>
            <p>Weekly digest of React patterns, hooks, and performance tricks. No spam — ever.</p>
          </div>
          {subbed ? (
            <div className="nl-success"><span>✓</span> You're subscribed! Check your inbox.</div>
          ) : (
            <form className="nl-form" onSubmit={e=>{ e.preventDefault(); if(email){ setSubbed(true); show(`${email} subscribed!`,"success"); } }}>
              <input type="email" placeholder="your@email.com" value={email} onChange={e=>setEmail(e.target.value)} required/>
              <button type="submit" className="btn btn-primary">Subscribe</button>
            </form>
          )}
        </div>
      </section>

      <section className="cta-banner">
        <h2>Ready to level up your React skills?</h2>
        <p>Join 50,000+ developers. Start for free — no credit card required.</p>
        <div className="hero-cta">
          <Link to="/login"   className="btn btn-white btn-lg">Start for Free</Link>
          <Link to="/pricing" className="btn btn-ghost-white btn-lg">See Plans</Link>
        </div>
      </section>
    </main>
  );
}

function Courses() {
  usePageTitle("Courses");
  const [cat,   setCat]   = useState("All");
  const [query, setQuery] = useState("");
  const cats = ["All","React","TypeScript","Full Stack"];
  const filtered = COURSES.filter(c=>(cat==="All"||c.category===cat)&&c.title.toLowerCase().includes(query.toLowerCase()));
  return (
    <main className="page">
      <div className="page-header"><h1>All Courses</h1><p>From fundamentals to advanced — every React skill you need.</p></div>
      <div className="courses-toolbar">
        <div className="cat-tabs">{cats.map(c=><button key={c} className={`cat-tab ${cat===c?"active":""}`} onClick={()=>setCat(c)}>{c}</button>)}</div>
        <input className="search-input" type="search" placeholder="Search courses…" value={query} onChange={e=>setQuery(e.target.value)}/>
      </div>
      {filtered.length===0
        ? <div className="empty-state"><span>🔍</span><p>No courses match your search.</p></div>
        : <div className="course-grid course-grid-wide">{filtered.map(c=><CourseCard key={c.id} c={c}/>)}</div>}
    </main>
  );
}

// ── Course detail page (fixes the "data filling" issue) ───────────────────────
function CourseDetail() {
  const { slug }    = useParams();
  const navigate    = useNavigate();
  const { show }    = useContext(ToastCtx);
  const { user }    = useContext(AuthCtx);
  const { enroll }  = useContext(AuthCtx);
  const [openSec,   setOpenSec]   = useState(0);
  const [showRzp,   setShowRzp]   = useState(false);
  const [showModal, setShowModal] = useState(false);

  const course = COURSES.find(c=>c.slug===slug);
  if (!course) return <NotFound/>;

  const curriculum = CURRICULUM[course.slug] ?? generateCurriculum(course);
  const totalLessons = curriculum.reduce((a,s)=>a+s.lessons.length,0);

  const handleEnroll = () => {
    if (!user) { navigate("/login"); return; }
    if (course.price===0) { enroll(course.id); setShowModal(true); return; }
    if (IS_DEMO.razorpay||true) { setShowRzp(true); return; }
    // live Razorpay path (same as PricingCard)
    const rzp = new window.Razorpay({ key:RAZORPAY_KEY, amount:course.price*100, currency:"INR", name:"DevForge Academy", description:course.title, prefill:{ name:user.name,email:user.email }, theme:{ color:"#7c3aed" }, handler:(res:unknown)=>{ const r=res as{razorpay_payment_id:string}; enroll(course.id); setShowModal(true); if(!IS_DEMO.emailjs) emailjs.send(EMAILJS.serviceId,EMAILJS.paymentTemplate,{ to_name:user.name,to_email:user.email,course_name:course.title,amount:`₹${course.price}`,payment_id:r.razorpay_payment_id },EMAILJS.publicKey).catch(()=>{}); }, modal:{ ondismiss:()=>show("Payment cancelled","info") } });
    rzp.open();
  };

  const onRzpSuccess = (payId:string) => {
    setShowRzp(false); enroll(course.id); setShowModal(true);
    show(`🎉 Enrolled in ${course.title}!`,"success");
    if(!IS_DEMO.emailjs&&user) emailjs.send(EMAILJS.serviceId,EMAILJS.paymentTemplate,{ to_name:user.name,to_email:user.email,course_name:course.title,amount:`₹${course.price}`,payment_id:payId },EMAILJS.publicKey).catch(()=>{});
  };

  const isEnrolled = user?.enrolled.includes(course.id);

  return (
    <main className="cd-page">
      <div className={`cd-hero ${course.grad}`}>
        <div className="cd-hero-inner">
          <button className="btn btn-ghost-white btn-sm cd-back" onClick={()=>navigate(-1)}>← Back</button>
          <div className="cd-hero-content">
            <span className="cd-big-icon">{course.icon}</span>
            <div className="cd-hero-text">
              <div className="cd-badges"><Badge variant="white">{course.category}</Badge><Badge variant="white">{course.level}</Badge></div>
              <h1>{course.title}</h1>
              <p>{course.subtitle}</p>
              <div className="cd-hero-stats">
                <span><Stars n={Math.floor(course.rating)}/> <strong>{course.rating}</strong></span>
                <span>👥 {course.students.toLocaleString()} students</span>
                <span>📚 {totalLessons} lessons · {course.duration}</span>
                <span>📶 {course.level}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="cd-body">
        <div className="cd-main">
          <section className="cd-section">
            <h2>What you'll learn</h2>
            <div className="learn-grid">
              {[...course.tags,"Real-world projects","Best practices & patterns","Performance optimisation","Clean, readable code"].map(t=>(
                <div key={t} className="learn-item"><span>✓</span>{t}</div>
              ))}
            </div>
          </section>

          <section className="cd-section">
            <h2>Course curriculum</h2>
            <p className="cd-sub">{curriculum.length} sections · {totalLessons} lessons · {course.duration}</p>
            {curriculum.map((sec,i)=>(
              <div key={i} className={`cur-section ${openSec===i?"open":""}`}>
                <button className="cur-header" onClick={()=>setOpenSec(openSec===i?-1:i)}>
                  <span className="cur-title">{sec.title}</span>
                  <span className="cur-meta">{sec.lessons.length} lessons</span>
                  <span className="cur-arrow">{openSec===i?"▲":"▼"}</span>
                </button>
                {openSec===i && (
                  <ul className="cur-lessons">
                    {sec.lessons.map((l,j)=>(
                      <li key={j}>
                        <span className={`lesson-lock ${l.free?"free":""}`}>{l.free?"▶":"🔒"}</span>
                        <span className="lesson-name">{l.name}{l.free&&<Badge variant="success">Preview</Badge>}</span>
                        <span className="lesson-dur">{l.duration}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </section>

          <section className="cd-section">
            <h2>Your instructor</h2>
            <div className="instructor-card">
              <Avatar initials={course.initials} colorClass={course.grad} size="lg"/>
              <div className="instructor-info">
                <h3>{course.instructor}</h3>
                <p className="inst-title">Senior React Engineer · DevForge Instructor</p>
                <div className="inst-stats">
                  <span>⭐ 4.9 rating</span>
                  <span>👨‍🎓 {Math.floor(course.students*2.5).toLocaleString()} students</span>
                  <span>🎥 {COURSES.filter(c=>c.instructor===course.instructor).length} courses</span>
                </div>
                <p className="inst-bio">{TEAM.find(m=>m.name===course.instructor)?.bio ?? "Expert React instructor with years of real-world experience."}</p>
              </div>
            </div>
          </section>
        </div>

        <aside className="cd-sidebar">
          <div className="enroll-card">
            <div className={`enroll-thumb ${course.grad}`}><span>{course.icon}</span></div>
            <div className="enroll-price">
              {course.price===0?<span className="price-free">Free</span>:<span className="price-inr">₹{course.price.toLocaleString()}</span>}
              {course.price>0&&<span className="price-orig">₹{Math.round(course.price*2.5).toLocaleString()}</span>}
            </div>
            {isEnrolled ? (
              <Link to="/dashboard" className="btn btn-outline full-width">Continue Learning →</Link>
            ) : (
              <button className="btn btn-primary full-width btn-lg" onClick={handleEnroll}>
                {course.price===0?"Enroll for Free":`Buy for ₹${course.price.toLocaleString()}`}
              </button>
            )}
            {course.price>0&&<p className="enroll-guarantee">✓ 30-day money-back guarantee</p>}
            <h4>This course includes:</h4>
            <ul className="includes-list">
              <li><span>🎥</span>{course.duration} on-demand video</li>
              <li><span>💻</span>Downloadable source code</li>
              <li><span>📜</span>Certificate of completion</li>
              <li><span>💬</span>Discord community access</li>
              <li><span>♾️</span>Full lifetime access</li>
              {course.price>0&&<li><span>📱</span>Access on mobile & desktop</li>}
            </ul>
            <div className="enroll-share">
              <button className="btn btn-ghost btn-sm" onClick={()=>{ navigator.clipboard?.writeText(window.location.href); show("Link copied!","success"); }}>🔗 Share</button>
            </div>
          </div>
        </aside>
      </div>

      {showRzp&&user&&<MockRazorpayModal amountINR={course.price} displayPrice={`₹${course.price.toLocaleString()}`} description={course.title} user={user} onSuccess={onRzpSuccess} onClose={()=>setShowRzp(false)}/>}
      {showModal&&<EnrollModal course={course} onClose={()=>setShowModal(false)}/>}
    </main>
  );
}

function Pricing() {
  usePageTitle("Pricing");
  const faqs=[
    { q:"Can I switch plans later?",           a:"Yes — upgrade or downgrade anytime from your dashboard with immediate effect." },
    { q:"Is there a free trial for Pro?",      a:"We offer a 7-day money-back guarantee on all paid plans, no questions asked." },
    { q:"What payment methods are supported?", a:"UPI, cards (Visa/Mastercard/RuPay), net banking, and wallets via Razorpay." },
    { q:"Do prices include GST?",              a:"Prices shown are exclusive of 18% GST which is added at checkout." },
  ];
  return (
    <main className="page">
      <div className="page-header"><h1>Simple, transparent pricing</h1><p>Start free. Upgrade when you're ready. Cancel any time.</p></div>
      <div className="pricing-grid">{PLANS.map(p=><PricingCard key={p.id} plan={p}/>)}</div>
      <div className="faq-section">
        <h2 className="section-title">Frequently asked questions</h2>
        <div className="faq-grid">{faqs.map(f=><div className="faq-card" key={f.q}><h4>{f.q}</h4><p>{f.a}</p></div>)}</div>
      </div>
    </main>
  );
}

function About() {
  usePageTitle("About");
  const [loading, setLoading] = useState(true);
  useEffect(()=>{ const t=setTimeout(()=>setLoading(false),900); return()=>clearTimeout(t); },[]);
  return (
    <main className="page">
      <div className="page-header">
        <h1>We're on a mission to make React learnable.</h1>
        <p>DevForge started in 2021 when two engineers got tired of React courses that were either too shallow or outdated. Today we serve 50,000+ developers across 120+ countries.</p>
      </div>
      <div className="about-stats">
        <StatCounter value={50000} suffix="+" label="Students taught"/>
        <StatCounter value={120} suffix="+" label="Countries"/>
        <StatCounter value={50} suffix="+" label="Courses"/>
        <StatCounter value={4} suffix=".9★" label="Avg rating"/>
      </div>
      <section className="section"><h2 className="section-title">Meet the team</h2>
        <div className="team-grid">
          {loading ? Array.from({length:4}).map((_,i)=>(
            <div className="team-card" key={i}><Skeleton w="72px" h="72px"/><Skeleton w="60%" h="1.1rem"/><Skeleton w="40%" h=".85rem"/></div>
          )) : TEAM.map(m=>(
            <div className="team-card" key={m.name}>
              <Avatar initials={m.initials} colorClass={m.color} size="lg"/>
              <h3>{m.name}</h3>
              <p className="team-role">{m.role}</p>
              <p className="team-bio">{m.bio}</p>
              <Badge variant="soft">{m.courses} courses</Badge>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

function Contact() {
  usePageTitle("Contact");
  const { show } = useContext(ToastCtx);
  const [fields, setFields] = useState({ name:"",email:"",subject:"",message:"" });
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const patch=(k:keyof typeof fields)=>(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>)=>setFields(f=>({...f,[k]:e.target.value}));

  const submit = async (e:React.FormEvent) => {
    e.preventDefault(); setLoading(true);
    try {
      if (IS_DEMO.emailjs) {
        // Demo mode: simulate the email send — no error, no "please mail us"
        await new Promise(r=>setTimeout(r,900));
      } else {
        await emailjs.send(EMAILJS.serviceId, EMAILJS.contactTemplate, {
          from_name:fields.name, from_email:fields.email,
          subject:fields.subject, message:fields.message, reply_to:fields.email,
        }, EMAILJS.publicKey);
      }
      setSent(true);
      show("Message sent! We'll reply within 24 hours.","success");
    } catch {
      show("Something went wrong. Please try again shortly.","error");
    } finally { setLoading(false); }
  };

  if (sent) return (
    <main className="page page-center">
      <div className="success-card">
        <div className="success-circle">✓</div>
        <h2>Message Sent!</h2>
        <p>Thanks, <strong>{fields.name}</strong>! We'll reply to <strong>{fields.email}</strong> within 24 hours.</p>
        {IS_DEMO.emailjs&&<p className="demo-note">🔧 Demo mode — in production, a real email is sent via EmailJS.</p>}
        <button className="btn btn-primary" onClick={()=>{ setSent(false); setFields({name:"",email:"",subject:"",message:""}); }}>Send another</button>
      </div>
    </main>
  );

  return (
    <main className="page">
      <div className="page-header"><h1>Get in touch</h1><p>Have a question about a course, billing, or partnership? We'd love to hear from you.</p></div>
      <div className="contact-layout">
        <aside className="contact-info">
          <h3>Contact info</h3>
          {[{icon:"✉️",label:"Email",val:"hello@devforge.dev"},{icon:"📍",label:"Location",val:"Bangalore, India"},{icon:"⏱️",label:"Response time",val:"Within 24 hours"},{icon:"💬",label:"Discord",val:"discord.gg/devforge"}].map(i=>(
            <div className="info-row" key={i.label}><span className="info-icon">{i.icon}</span><div><strong>{i.label}</strong><span>{i.val}</span></div></div>
          ))}
          {IS_DEMO.emailjs&&<div className="contact-demo-note">🔧 Demo mode active. Add your EmailJS keys in <code>App.tsx</code> to send real emails.</div>}
        </aside>
        <form className="contact-form" onSubmit={submit}>
          <div className="form-row">
            <div className="form-group"><label htmlFor="c-name">Full name</label><input id="c-name" type="text" placeholder="Your name" value={fields.name} onChange={patch("name")} required/></div>
            <div className="form-group"><label htmlFor="c-email">Email address</label><input id="c-email" type="email" placeholder="you@example.com" value={fields.email} onChange={patch("email")} required/></div>
          </div>
          <div className="form-group"><label htmlFor="c-sub">Subject</label>
            <select id="c-sub" value={fields.subject} onChange={patch("subject")} required>
              <option value="">Choose a topic…</option>
              <option>Course question</option><option>Billing &amp; payment</option><option>Partnership</option><option>Technical issue</option><option>Other</option>
            </select>
          </div>
          <div className="form-group"><label htmlFor="c-msg">Message</label><textarea id="c-msg" rows={5} placeholder="Tell us what's on your mind…" value={fields.message} onChange={patch("message")} required/></div>
          <button type="submit" className={`btn btn-primary full-width ${loading?"loading":""}`} disabled={loading}>{loading?"Sending…":"Send Message"}</button>
          <p className="form-note">We'll also send a confirmation to your email address.</p>
        </form>
      </div>
    </main>
  );
}

function Dashboard() {
  usePageTitle("Dashboard");
  const { user } = useContext(AuthCtx);
  const navigate = useNavigate();
  useEffect(()=>{ if(!user)navigate("/login"); },[user,navigate]);
  if (!user) return null;
  const enrolledCourses = COURSES.filter(c=>user.enrolled.includes(c.id));
  const progress = enrolledCourses.map((c,i)=>({ course:c, pct:[75,40,20][i]||10 }));
  return (
    <main className="page">
      <div className="dashboard-header">
        <div><h1>Welcome back, {user.name.split(" ")[0]} 👋</h1><p>Continue where you left off.</p></div>
        <Link to="/pricing" className="btn btn-primary">Upgrade to Pro ⚡</Link>
      </div>
      <div className="dash-stats">
        {[{icon:"📚",label:"In Progress",val:String(enrolledCourses.length)},{icon:"✅",label:"Completed",val:"1"},{icon:"🔥",label:"Day Streak",val:"7"},{icon:"⏱️",label:"Hours Learned",val:"14"}].map(s=>(
          <div className="dash-stat-card" key={s.label}><span className="dash-stat-icon">{s.icon}</span><strong>{s.val}</strong><span>{s.label}</span></div>
        ))}
      </div>
      <section className="section">
        <h2>Continue learning</h2>
        {progress.length===0?<p className="muted">No courses yet. <Link to="/courses">Browse courses →</Link></p>:(
          <div className="progress-list">
            {progress.map(({course:c,pct})=>(
              <div className="progress-card" key={c.id}>
                <div className={`progress-thumb ${c.grad}`}><span>{c.icon}</span></div>
                <div className="progress-info">
                  <h4>{c.title}</h4><span>{c.instructor} · {c.lessons} lessons</span>
                  <div className="progress-bar-wrap"><div className="progress-bar" style={{width:`${pct}%`}}/></div>
                  <span className="progress-pct">{pct}% complete</span>
                </div>
                <Link to={`/courses/${c.slug}`} className="btn btn-outline btn-sm">Resume →</Link>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className="section">
        <div className="section-header"><h2>Recommended for you</h2><Link to="/courses" className="link-arrow">All courses →</Link></div>
        <div className="course-grid">{COURSES.filter(c=>!user.enrolled.includes(c.id)).slice(0,3).map(c=><CourseCard key={c.id} c={c}/>)}</div>
      </section>
    </main>
  );
}

function Wishlist() {
  usePageTitle("Wishlist");
  const { wishlist } = useContext(WishlistCtx);
  const saved = COURSES.filter(c=>wishlist.has(c.id));
  return (
    <main className="page">
      <div className="page-header"><h1>Your Wishlist</h1><p>{saved.length} course{saved.length!==1?"s":""} saved</p></div>
      {saved.length===0
        ? <div className="empty-state"><span>♡</span><p>No saved courses yet.<br/><Link to="/courses">Browse courses →</Link></p></div>
        : <div className="course-grid course-grid-wide">{saved.map(c=><CourseCard key={c.id} c={c}/>)}</div>}
    </main>
  );
}

function Login() {
  usePageTitle("Sign In");
  const { login }  = useContext(AuthCtx);
  const { show }   = useContext(ToastCtx);
  const navigate   = useNavigate();
  const [tab, setTab]       = useState<"login"|"signup">("login");
  const [f, setF]           = useState({ name:"",email:"",password:"" });
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const patch=(k:keyof typeof f)=>(e:React.ChangeEvent<HTMLInputElement>)=>setF(p=>({...p,[k]:e.target.value}));
  const submit = async (e:React.FormEvent) => {
    e.preventDefault(); setLoading(true);
    await new Promise(r=>setTimeout(r,900));
    login(tab==="signup"?f.name:f.email.split("@")[0],f.email);
    show(`${tab==="signup"?"Account created":"Signed in"} successfully!`,"success");
    navigate("/dashboard");
  };
  return (
    <main className="page page-center">
      <div className="auth-card">
        <div className="auth-logo"><Logo size={40}/></div>
        <div className="auth-tabs">
          <button className={tab==="login"?"active":""} onClick={()=>setTab("login")}>Sign In</button>
          <button className={tab==="signup"?"active":""} onClick={()=>setTab("signup")}>Sign Up</button>
        </div>
        <form onSubmit={submit}>
          {tab==="signup"&&<div className="form-group"><label>Full name</label><input type="text" placeholder="Your full name" value={f.name} onChange={patch("name")} required/></div>}
          <div className="form-group"><label>Email address</label><input type="email" placeholder="you@example.com" value={f.email} onChange={patch("email")} required/></div>
          <div className="form-group">
            <label>Password<button type="button" className="show-pass" onClick={()=>setShowPass(s=>!s)}>{showPass?"Hide":"Show"}</button></label>
            <input type={showPass?"text":"password"} placeholder="••••••••" value={f.password} onChange={patch("password")} required/>
          </div>
          <button type="submit" className={`btn btn-primary full-width ${loading?"loading":""}`} disabled={loading}>{loading?"Please wait…":tab==="login"?"Sign In":"Create Account"}</button>
        </form>
        <p className="auth-note">{tab==="login"?"No account? ":"Already have one? "}<button type="button" className="link-btn" onClick={()=>setTab(tab==="login"?"signup":"login")}>{tab==="login"?"Sign Up free":"Sign In"}</button></p>
      </div>
    </main>
  );
}

function UserProfile() {
  const { id } = useParams(); usePageTitle(`User #${id}`);
  const { show } = useContext(ToastCtx);
  const [followed, setFollowed] = useState(false);
  return (
    <main className="page page-center">
      <div className="profile-card">
        <Avatar initials={(id??"U1").slice(-2).toUpperCase()} colorClass="grad-1" size="lg"/>
        <h2>User #{id}</h2>
        <p className="profile-bio">React developer · Open-source contributor · Coffee enthusiast</p>
        <div className="profile-stats">
          {[["42","Projects"],["1.2k","Commits"],["7","Teams"],["89","PRs"]].map(([v,l])=>(
            <div key={l} className="p-stat"><strong>{v}</strong><span>{l}</span></div>
          ))}
        </div>
        <div className="profile-actions">
          <button className={`btn ${followed?"btn-outline":"btn-primary"}`} onClick={()=>{ setFollowed(f=>!f); show(followed?"Unfollowed":"Now following!",followed?"info":"success"); }}>
            {followed?"✓ Following":"+ Follow"}
          </button>
          <Link to="/contact" className="btn btn-outline">Message</Link>
        </div>
        <div className="tag-row">{["React","TypeScript","Node.js","GraphQL","Docker"].map(s=><Badge key={s} variant="soft">{s}</Badge>)}</div>
      </div>
    </main>
  );
}

function NotFound() {
  usePageTitle("404");
  return (
    <main className="page page-center">
      <div className="not-found">
        <div className="nf-code">404</div>
        <h2>Page not found</h2>
        <p>The page you're looking for doesn't exist or has been moved.</p>
        <Link to="/" className="btn btn-primary">Back to Home</Link>
      </div>
    </main>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// APP ROOT
// ══════════════════════════════════════════════════════════════════════════════
function AppShell() {
  return (
    <div className="app-shell">
      <Navbar/>
      <div className="app-body">
        <PageTransition>
          <Routes>
            <Route path="/"              element={<Home/>}/>
            <Route path="/courses"       element={<Courses/>}/>
            <Route path="/courses/:slug" element={<CourseDetail/>}/>
            <Route path="/pricing"       element={<Pricing/>}/>
            <Route path="/about"         element={<About/>}/>
            <Route path="/contact"       element={<Contact/>}/>
            <Route path="/dashboard"     element={<Dashboard/>}/>
            <Route path="/wishlist"      element={<Wishlist/>}/>
            <Route path="/login"         element={<Login/>}/>
            <Route path="/user/:id"      element={<UserProfile/>}/>
            <Route path="*"              element={<NotFound/>}/>
          </Routes>
        </PageTransition>
      </div>
      <Footer/>
      <ScrollToTop/>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <WishlistProvider>
            <ToastProvider>
              <AppShell/>
            </ToastProvider>
          </WishlistProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
