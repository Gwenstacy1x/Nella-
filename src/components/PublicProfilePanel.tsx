import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type PublicProfile = {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  is_public: boolean;
  follower_count: number;
  following_count: number;
};
type ProfilePost = { id: string; user_id: string; body: string; media_url: string | null; media_type: "image" | "video" | null; created_at: string };

export function PublicProfilePanel({ userId, viewerId, onBack }: { userId: string; viewerId: string; onBack: () => void }) {
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [posts, setPosts] = useState<ProfilePost[]>([]);
  const [following, setFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true); setError("");
    const { data: person, error: profileError } = await supabase.from("profiles").select("id,username,display_name,bio,avatar_url,is_public,follower_count,following_count").eq("id", userId).maybeSingle();
    if (profileError) setError(profileError.message);
    else if (!person) setError("This profile is unavailable or private.");
    else {
      const row = person as PublicProfile;
      setProfile(row);
      const { data: relation } = await supabase.from("follows").select("following_id").eq("follower_id", viewerId).eq("following_id", userId).maybeSingle();
      setFollowing(Boolean(relation));
      const { data: entries, error: postsError } = await supabase.from("posts").select("id,user_id,body,media_url,media_type,created_at").eq("user_id", userId).order("created_at", {ascending:false}).limit(60);
      if (postsError) setError(postsError.message);
      setPosts((entries ?? []) as ProfilePost[]);
    }
    setLoading(false);
  }, [userId, viewerId]);

  useEffect(() => { void load(); }, [load]);

  async function toggleFollow() {
    if (!supabase || !profile || userId === viewerId) return;
    setBusy(true); setError("");
    const result = following
      ? await supabase.from("follows").delete().eq("follower_id", viewerId).eq("following_id", userId)
      : await supabase.from("follows").insert({follower_id:viewerId,following_id:userId});
    if (result.error) setError(result.error.message);
    else {
      setFollowing(!following);
      setProfile((current) => current ? {...current, follower_count:Math.max(0,current.follower_count + (following ? -1 : 1))} : current);
    }
    setBusy(false);
  }

  return <main className="public-profile-page">
    <button className="back-button" onClick={onBack}>← Back to Home</button>
    {loading ? <div className="feed-empty">Loading profile…</div> : !profile ? <div className="feed-empty"><h2>Profile unavailable</h2><p>{error || "This account may be private."}</p></div> : <>
      <section className="public-profile-card">
        <div className="public-avatar">{profile.avatar_url ? <img src={profile.avatar_url} alt="" /> : (profile.username || "N").slice(0,1).toUpperCase()}</div>
        <div className="public-profile-main">
          <div className="public-profile-title"><div><h1>{profile.display_name || profile.username}</h1><p>@{profile.username}</p></div>
          {userId !== viewerId && <button className={following ? "follow-button following" : "follow-button"} disabled={busy} onClick={() => void toggleFollow()}>{busy ? "Please wait…" : following ? "Following" : "Follow"}</button>}
          </div>
          {profile.bio && <p className="public-bio">{profile.bio}</p>}
          <div className="public-stats"><span><strong>{posts.length}</strong> posts</span><span><strong>{profile.follower_count ?? 0}</strong> followers</span><span><strong>{profile.following_count ?? 0}</strong> following</span></div>
        </div>
      </section>
      {error && <p className="feed-error">{error}</p>}
      <div className="public-post-heading"><p className="eyebrow">POSTS</p><h2>Latest moments</h2></div>
      {posts.length === 0 ? <div className="feed-empty"><h2>No posts yet</h2><p>When this member shares something, it will appear here.</p></div> : <div className="public-post-grid">{posts.map((post) => <article className="public-post-card" key={post.id}>{post.media_url ? post.media_type === "video" ? <video src={post.media_url} controls playsInline /> : <img src={post.media_url} alt="Post media" loading="lazy" /> : <p>{post.body}</p>}{post.media_url && post.body && <p>{post.body}</p>}</article>)}</div>}
    </>}
  </main>;
}
