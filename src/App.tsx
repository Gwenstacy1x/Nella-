import { useState } from "react";

type Section = "Explore" | "Tweets" | "Messages" | "Notifications" | "Profile";

const navigation: { name: Section; icon: string }[] = [
  { name: "Tweets", icon: "⌁" },
  { name: "Explore", icon: "◉" },
  { name: "Messages", icon: "✉" },
];

function App() {
  const [active, setActive] = useState<Section>("Explore");
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  return (
    <main className={`app ${theme}`} dir="ltr">
      <aside className="rail">
        <a className="brand" href="#" aria-label="Nella home">n.</a>
        <div className="rail-links">
          {navigation.map((item) => (
            <button
              className={active === item.name ? "rail-link selected" : "rail-link"}
              key={item.name}
              onClick={() => setActive(item.name)}
              aria-label={item.name}
              title={item.name}
            >
              <span className="rail-icon">{item.icon}</span>
              <span className="rail-label">{item.name}</span>
            </button>
          ))}
        </div>
        <button className="rail-link utility" onClick={() => setActive("Notifications")} title="Notifications">
          <span className="rail-icon">♧</span><span className="rail-label">Notifications</span>
        </button>
        <button className="avatar-button" onClick={() => setActive("Profile")} aria-label="Profile">G</button>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div className="mobile-brand">nella<span>.</span></div>
          <div className="search"><span>⌕</span><input aria-label="Search Nella" placeholder="Search Nella" /></div>
          <div className="top-actions">
            <button className="icon-button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Toggle theme">{theme === "dark" ? "☼" : "☾"}</button>
            <button className="new-post" onClick={() => setActive("Tweets")}>＋ <span>Create</span></button>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">YOUR WORLD, CONNECTED</p>
              <h1>{active}</h1>
              <p className="subheading">{active === "Explore" ? "Discover what’s happening around you." : `Your Nella ${active.toLowerCase()} space.`}</p>
            </div>
            <div className="heading-mark">N</div>
          </div>

          {active === "Explore" && (
            <>
              <div className="section-row"><h2>Discover</h2><button className="text-button">See all</button></div>
              <div className="category-grid">
                {["For you", "Technology", "Design", "Culture"].map((item, index) => (
                  <button className={index === 0 ? "category active-category" : "category"} key={item}>{item}<span>0{index + 1}</span></button>
                ))}
              </div>
              <div className="empty-card">
                <div className="empty-symbol">✳</div>
                <h2>Your next discovery starts here.</h2>
                <p>Posts, photos, and videos from the Nella community will appear here as the Explore feed is connected.</p>
                <button className="primary-button" onClick={() => setActive("Tweets")}>Create your first post <span>↗</span></button>
              </div>
            </>
          )}

          {active === "Tweets" && <div className="empty-card"><div className="empty-symbol">⌁</div><h2>Make your voice heard.</h2><p>Your timeline will show posts from people you follow. Publishing will be enabled after accounts and the database are connected.</p><button className="primary-button">Compose a post <span>↗</span></button></div>}
          {active === "Messages" && <div className="empty-card"><div className="empty-symbol">✉</div><h2>Your conversations belong here.</h2><p>Private and group conversations will appear here once secure message storage and realtime delivery are implemented.</p><button className="primary-button">New message <span>↗</span></button></div>}
          {active === "Notifications" && <div className="empty-card"><div className="empty-symbol">♧</div><h2>You’re all caught up.</h2><p>Notifications will appear here when activity is connected.</p></div>}
          {active === "Profile" && <div className="empty-card"><div className="profile-placeholder">G</div><h2>Your Nella profile</h2><p>Profile setup and account settings are part of the next implementation stage.</p></div>}
          <footer className="footer"><span>© 2026 NELLA</span><span>CONNECT DIFFERENTLY.</span></footer>
        </div>
      </section>

      <nav className="mobile-nav" aria-label="Main navigation">
        {navigation.map((item) => (
          <button key={item.name} className={active === item.name ? "mobile-link active-mobile" : "mobile-link"} onClick={() => setActive(item.name)}>
            <span>{item.icon}</span><small>{item.name}</small>
          </button>
        ))}
      </nav>
    </main>
  );
}

export default App;
