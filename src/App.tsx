import { FormEvent, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "./lib/supabase";
import { FeedPanel } from "./components/FeedPanel";
import { PublicProfilePanel } from "./components/PublicProfilePanel";

type Profile = {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  is_public: boolean;
};

type AuthMode = "signin" | "signup" | "reset";

function AuthScreen() {
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (!supabase) throw new Error("Nella is not connected to its backend yet.");
      if (mode === "signup") {
        if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
          throw new Error("Username must be 3–24 characters and use letters, numbers, or underscores.");
        }
        const { error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { username: username.trim().toLowerCase() } },
        });
        if (signUpError) throw signUpError;
        setNotice("Account created. Check your email to confirm your address, then sign in.");
        setMode("signin");
      } else if (mode === "reset") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim());
        if (resetError) throw resetError;
        setNotice("If an account exists for this email, a password reset link will be sent.");
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <a className="auth-brand" href="#" aria-label="Nella">nella<span>.</span></a>
        <p className="eyebrow">YOUR WORLD, CONNECTED</p>
        <h1>{mode === "signup" ? "Create your account" : mode === "reset" ? "Reset password" : "Welcome back"}</h1>
        <p className="auth-copy">
          {mode === "signup" ? "Join Nella and create your own space." : mode === "reset" ? "We’ll send a reset link to your email." : "Sign in to continue to your Nella space."}
        </p>
        <form className="auth-form" onSubmit={submit}>
          {mode === "signup" && (
            <label>Username
              <input value={username} onChange={(event) => setUsername(event.target.value)} placeholder="your_username" autoComplete="username" required minLength={3} maxLength={24} />
            </label>
          )}
          <label>Email
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" required />
          </label>
          {mode !== "reset" && (
            <label>Password
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={8} />
            </label>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          {notice && <p className="form-notice" role="status">{notice}</p>}
          <button className="auth-submit" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "reset" ? "Send reset link" : "Sign in"}</button>
        </form>
        <div className="auth-links">
          {mode === "signin" && <button onClick={() => { setMode("reset"); setError(""); setNotice(""); }}>Forgot password?</button>}
          <button onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setError(""); setNotice(""); }}>
            {mode === "signup" ? "Already have an account? Sign in" : "New to Nella? Create an account"}
          </button>
          {mode === "reset" && <button onClick={() => setMode("signin")}>Back to sign in</button>}
        </div>
      </section>
      <p className="auth-footnote">Nella · A space to connect</p>
    </main>
  );
}

function ProfilePanel({ userId, email, onSignOut }: { userId: string; email: string; onSignOut: () => void }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    async function loadProfile() {
      if (!supabase) return;
      const { data, error: loadError } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
      if (!alive) return;
      if (loadError) setError(loadError.message);
      if (data) {
        const row = data as Profile;
        setProfile(row);
        setUsername(row.username ?? "");
        setDisplayName(row.display_name ?? "");
        setBio(row.bio ?? "");
        setIsPublic(row.is_public ?? true);
      } else if (!loadError) {
        setError("Your profile is not ready yet. Apply the database migration from supabase/migrations/ before continuing.");
      }
      setLoading(false);
    }
    void loadProfile();
    return () => { alive = false; };
  }, [userId]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    if (!/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
      setError("Username must be 3–24 characters and use letters, numbers, or underscores.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    const values = {
      id: userId,
      username: username.trim().toLowerCase(),
      display_name: displayName.trim().slice(0, 60),
      bio: bio.trim().slice(0, 160),
      is_public: isPublic,
      updated_at: new Date().toISOString(),
    };
    const { data, error: saveError } = await supabase.from("profiles").upsert(values).select("*").single();
    if (saveError) setError(saveError.code === "23505" ? "That username is already taken." : saveError.message);
    else {
      setProfile(data as Profile);
      setMessage("Profile saved.");
    }
    setSaving(false);
  }

  return (
    <main className="account-shell">
      <header className="account-header"><a className="auth-brand" href="#">nella<span>.</span></a><button className="signout-button" onClick={onSignOut}>Sign out</button></header>
      <section className="account-card">
        <p className="eyebrow">YOUR ACCOUNT</p>
        <h1>Your profile</h1>
        <p className="auth-copy">{email}</p>
        {loading ? <p className="auth-copy">Loading profile…</p> : (
          <form className="auth-form" onSubmit={saveProfile}>
            <label>Username
              <input value={username} onChange={(event) => setUsername(event.target.value)} required minLength={3} maxLength={24} />
            </label>
            <label>Display name
              <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={60} placeholder="Your name" />
            </label>
            <label>Bio
              <textarea value={bio} onChange={(event) => setBio(event.target.value)} maxLength={160} rows={3} placeholder="A little about you…" />
            </label>
            <label className="privacy-toggle"><input type="checkbox" checked={isPublic} onChange={(event) => setIsPublic(event.target.checked)} /> Public profile</label>
            {error && <p className="form-error" role="alert">{error}</p>}
            {message && <p className="form-notice" role="status">{message}</p>}
            <button className="auth-submit" disabled={saving}>{saving ? "Saving…" : "Save profile"}</button>
          </form>
        )}
        {profile && <p className="profile-id">Profile ID: {profile.id.slice(0, 8)}…</p>}
      </section>
    </main>
  );
}


function DemoPreview() {
  const [tab, setTab] = useState<"Explore" | "Tweets" | "Messages">("Explore");
  const [liked, setLiked] = useState<number[]>([]);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const samples = [
    { id: 1, name: "Nella Studio", handle: "nella", time: "2h", text: "A new space for everything that connects us. Welcome to Nella.", art: "art-one", tag: "N" },
    { id: 2, name: "Mina Rahimi", handle: "mina.r", time: "4h", text: "Little moments, big memories. ✦", art: "art-two", tag: "M" },
    { id: 3, name: "Arman", handle: "arman.jpg", time: "6h", text: "Somewhere between the city and the sea.", art: "art-three", tag: "A" },
  ];
  return <div className={`app demo-app ${theme}`} dir="ltr">
    <aside className="rail"><a className="brand" href="#">n.</a><div className="rail-links">
      <button className={`rail-link ${tab === "Explore" ? "selected" : ""}`} onClick={() => setTab("Explore")}><span className="rail-icon">⌕</span><span className="rail-label">Explore</span></button>
      <button className={`rail-link ${tab === "Tweets" ? "selected" : ""}`} onClick={() => setTab("Tweets")}><span className="rail-icon">▤</span><span className="rail-label">Tweets</span></button>
      <button className={`rail-link ${tab === "Messages" ? "selected" : ""}`} onClick={() => setTab("Messages")}><span className="rail-icon">▱</span><span className="rail-label">Messages</span></button>
    </div><button className="avatar-button">G</button></aside>
    <section className="workspace"><header className="topbar"><div className="mobile-brand">nella<span>.</span></div><div className="search"><span>⌕</span><input placeholder="Search Nella" /></div><div className="top-actions"><button className="icon-button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? "☼" : "☾"}</button><span className="demo-badge">PREVIEW</span></div></header>
    <main className="demo-content"><div className="demo-title"><div><p className="eyebrow">YOUR WORLD, CONNECTED</p><h1>{tab}</h1><p className="subheading">{tab === "Explore" ? "Discover moments from your community." : tab === "Tweets" ? "What’s happening around you." : "Your conversations, all in one place."}</p></div><span className="demo-monogram">n.</span></div>
    {tab === "Explore" ? <>
      <div className="story-strip">{[["N","Your story"],["M","mina.r"],["A","arman.jpg"],["S","sara"],["R","reza"]].map(([letter,name],i)=><div className="story" key={name}><div className={`story-ring ring-${i}`}><span>{letter}</span></div><small>{name}</small></div>)}</div>
      <div className="demo-filter"><button className="chosen">For you</button><button>Following</button><button>Trending</button></div>
      <div className="demo-grid">{samples.map((post)=><article className="demo-post" key={post.id}><div className={`demo-art ${post.art}`}><span>{post.tag}</span></div><div className="demo-post-info"><div className="demo-author"><span className="mini-avatar">{post.tag}</span><div><strong>{post.name}</strong><small>@{post.handle} · {post.time}</small></div><button className="more-button">···</button></div><p>{post.text}</p><div className="demo-actions"><button onClick={()=>setLiked(v=>v.includes(post.id)?v.filter(x=>x!==post.id):[...v,post.id])}>{liked.includes(post.id)?"♥":"♡"} <small>{liked.includes(post.id)?"Liked":"Like"}</small></button><button>◯ <small>Comment</small></button><button>↗ <small>Share</small></button><button className="save-demo">♧</button></div></div></article>)}</div>
    </> : tab === "Tweets" ? <div className="demo-empty"><span>✳</span><h2>Your timeline is ready for ideas.</h2><p>Short updates and conversations will live here.</p><button className="primary-button">Write a tweet</button></div> : <div className="demo-chat"><div className="chat-person"><span className="mini-avatar">M</span><div><strong>Mina Rahimi</strong><small>Active recently</small></div><span>›</span></div><div className="chat-person"><span className="mini-avatar">A</span><div><strong>Arman</strong><small>Let’s catch up soon.</small></div><span>›</span></div><div className="chat-person"><span className="mini-avatar">S</span><div><strong>Sara</strong><small>Sent you a photo</small></div><span>›</span></div></div>}
    <p className="demo-disclaimer">DEMO PREVIEW · Sample content only · Changes are not saved</p></main>
    <nav className="mobile-nav"><button className={tab==="Messages"?"active-mobile":"mobile-link"} onClick={()=>setTab("Messages")}>▱<small>Chat</small></button><button className={tab==="Explore"?"active-mobile demo-center":"demo-center"} onClick={()=>setTab("Explore")}>n.<small>Explore</small></button><button className={tab==="Tweets"?"active-mobile":"mobile-link"} onClick={()=>setTab("Tweets")}>▤<small>Tweets</small></button></nav>
  </section></div>;
}

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [page, setPage] = useState<"feed" | "profile" | "member">("feed");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) {
      setChecking(false);
      return;
    }
    let alive = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (alive) {
        setSession(data.session);
        setChecking(false);
      }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function signOut() {
    if (supabase) await supabase.auth.signOut();
    setSession(null);
  }

  if (!isSupabaseConfigured) return <DemoPreview />;

  if (checking) return <main className="auth-shell"><p className="auth-copy">Loading Nella…</p></main>;
  if (!session) return <AuthScreen />;

  return (
    <div className={`app ${theme}`} dir="ltr">
      <aside className="rail">
        <a className="brand" href="#" aria-label="Nella home">n.</a>
        <div className="rail-links">
          <button className={`rail-link ${page === "feed" ? "selected" : ""}`} onClick={() => { setSelectedUserId(null); setPage("feed"); }}><span className="rail-icon">⌂</span><span className="rail-label">Home</span></button>
          <button className={`rail-link ${page === "profile" ? "selected" : ""}`} onClick={() => { setSelectedUserId(null); setPage("profile"); }}><span className="rail-icon">◎</span><span className="rail-label">Profile</span></button>
        </div>
        <button className="rail-link utility" onClick={() => void signOut()} title="Sign out"><span className="rail-icon">↪</span><span className="rail-label">Sign out</span></button>
        <button className="avatar-button" aria-label="Profile">{(session.user.email ?? "N").slice(0, 1).toUpperCase()}</button>
      </aside>
      <section className="workspace">
        <header className="topbar">
          <div className="mobile-brand">nella<span>.</span></div>
          <div className="search"><span>⌕</span><input aria-label="Search Nella" placeholder="Search Nella" disabled /></div>
          <div className="top-actions">
            <button className="icon-button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Toggle theme">{theme === "dark" ? "☼" : "☾"}</button>
            <button className="new-post" onClick={() => { setSelectedUserId(null); setPage("feed"); }}>Create post</button>
          </div>
        </header>
        {page === "feed" ? <FeedPanel userId={session.user.id} onOpenProfile={(id) => { setSelectedUserId(id); setPage("member"); }} /> : page === "member" && selectedUserId ? <PublicProfilePanel userId={selectedUserId} viewerId={session.user.id} onBack={() => setPage("feed")} /> : <ProfilePanel userId={session.user.id} email={session.user.email ?? ""} onSignOut={() => void signOut()} />}
        <nav className="mobile-nav"><button className={`mobile-link ${page === "feed" ? "active-mobile" : ""}`} onClick={() => setPage("feed")}>⌂<small>Home</small></button><button className={`mobile-link ${page === "profile" ? "active-mobile" : ""}`} onClick={() => setPage("profile")}>◎<small>Profile</small></button><button className="mobile-link" onClick={() => void signOut()}>↪<small>Sign out</small></button></nav>
      </section>
    </div>
  );
}

export default App;
