import { FormEvent, useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Post = { id: string; user_id: string; body: string; media_url: string | null; media_type: "image" | "video" | null; created_at: string; likes_count?: number; liked?: boolean; username?: string; display_name?: string };
type Comment = { id: string; post_id: string; user_id: string; body: string; created_at: string; username?: string };
type Member = { id: string; username: string; display_name: string; bio: string; follower_count: number; following?: boolean };
type Notice = { id: string; actor_id: string; kind: "follow" | "like" | "comment"; post_id: string | null; created_at: string; read_at: string | null; actor_username?: string };

export function FeedPanel({ userId, onOpenProfile }: { userId: string; onOpenProfile: (id: string) => void }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [body, setBody] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaType, setMediaType] = useState<"image" | "video">("image");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [comments, setComments] = useState<Record<string, Comment[]>>({});
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [feedMode, setFeedMode] = useState<"for-you" | "following" | "saved">("for-you");
  const [memberQuery, setMemberQuery] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [memberLoading, setMemberLoading] = useState(false);
  const [notifications, setNotifications] = useState<Notice[]>([]);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [noticeLoading, setNoticeLoading] = useState(false);
  const [savedPostIds, setSavedPostIds] = useState<Set<string>>(new Set());

  const loadPosts = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError("");
    let authorIds: string[] | null = null;
    let savedIds: string[] | null = null;
    if (feedMode === "saved") {
      const { data: savedRows, error: savedError } = await supabase.from("saved_posts").select("post_id").eq("user_id", userId).order("created_at", { ascending: false });
      if (savedError) { setError(savedError.message); setLoading(false); return; }
      savedIds = (savedRows ?? []).map((row: { post_id: string }) => row.post_id);
      setSavedPostIds(new Set(savedIds));
      if (savedIds.length === 0) { setPosts([]); setLoading(false); return; }
    }
    if (feedMode === "following") {
      const { data: follows, error: followError } = await supabase.from("follows").select("following_id").eq("follower_id", userId);
      if (followError) { setError(followError.message); setLoading(false); return; }
      authorIds = [...new Set([userId, ...(follows ?? []).map((row: { following_id: string }) => row.following_id)])];
    }
    let query = supabase.from("posts").select("*").order("created_at", { ascending: false }).limit(50);
    if (authorIds) query = query.in("user_id", authorIds);
    if (savedIds) query = query.in("id", savedIds);
    const { data, error: loadError } = await query;
    if (loadError) { setError(loadError.message.includes("does not exist") ? "Posts database is not installed yet. Apply migration 002_posts.sql." : loadError.message); setLoading(false); return; }
    const rows = (data ?? []) as Post[];
    const ids = [...new Set(rows.map((post) => post.user_id))];
    const { data: profiles } = ids.length ? await supabase.from("profiles").select("id,username,display_name").in("id", ids) : { data: [] };
    const profileMap = new Map((profiles ?? []).map((p: { id: string; username: string; display_name: string }) => [p.id, p]));
    const postIds = rows.map((post) => post.id);
    const [{ data: likes }, { data: mine }, { data: saved }] = postIds.length ? await Promise.all([
      supabase.from("post_likes").select("post_id").in("post_id", postIds),
      supabase.from("post_likes").select("post_id").eq("user_id", userId).in("post_id", postIds),
      supabase.from("saved_posts").select("post_id").eq("user_id", userId).in("post_id", postIds)
    ]) : [{ data: [] }, { data: [] }, { data: [] }];
    const counts = new Map<string, number>();
    (likes ?? []).forEach((like: { post_id: string }) => counts.set(like.post_id, (counts.get(like.post_id) ?? 0) + 1));
    const mineSet = new Set((mine ?? []).map((like: { post_id: string }) => like.post_id));
    const savedSet = new Set((saved ?? []).map((item: { post_id: string }) => item.post_id));
    setSavedPostIds((current) => new Set([...current, ...savedSet]));
    setPosts(rows.map((post) => ({ ...post, ...(profileMap.get(post.user_id) ?? {}), likes_count: counts.get(post.id) ?? 0, liked: mineSet.has(post.id) })));
    setLoading(false);
  }, [userId, feedMode]);

  useEffect(() => { void loadPosts(); }, [loadPosts]);

  const loadNotifications = useCallback(async () => {
    if (!supabase) return;
    setNoticeLoading(true);
    const { data, error: noticeError } = await supabase.from("notifications").select("id,actor_id,kind,post_id,created_at,read_at").eq("recipient_id", userId).order("created_at", { ascending: false }).limit(30);
    if (noticeError) { setError(noticeError.message); setNoticeLoading(false); return; }
    const rows = (data ?? []) as Notice[];
    const actorIds = [...new Set(rows.map((row) => row.actor_id))];
    const { data: profiles } = actorIds.length ? await supabase.from("profiles").select("id,username").in("id", actorIds) : { data: [] };
    const names = new Map((profiles ?? []).map((p: { id: string; username: string }) => [p.id, p.username]));
    setNotifications(rows.map((row) => ({ ...row, actor_username: names.get(row.actor_id) ?? "member" })));
    setNoticeLoading(false);
  }, [userId]);

  useEffect(() => { void loadNotifications(); }, [loadNotifications]);

  async function markNotificationsRead() {
    if (!supabase) return;
    const now = new Date().toISOString();
    const { error: readError } = await supabase.from("notifications").update({ read_at: now }).eq("recipient_id", userId).is("read_at", null);
    if (readError) { setError(readError.message); return; }
    setNotifications((items) => items.map((item) => item.read_at ? item : { ...item, read_at: now }));
  }

  async function toggleNotifications() {
    const opening = !noticeOpen;
    setNoticeOpen(opening);
    if (opening) {
      await loadNotifications();
      await markNotificationsRead();
    }
  }

  const searchMembers = useCallback(async () => {
    if (!supabase) return;
    setMemberLoading(true);
    let query = supabase.from("profiles").select("id,username,display_name,bio,follower_count").neq("id", userId).eq("is_public", true).order("username").limit(20);
    if (memberQuery.trim()) query = query.ilike("username", `%${memberQuery.trim().replace(/[%_]/g, "")}%`);
    const { data, error: searchError } = await query;
    if (searchError) { setError(searchError.message); setMemberLoading(false); return; }
    const rows = (data ?? []) as Member[];
    const ids = rows.map((row) => row.id);
    const { data: follows } = ids.length ? await supabase.from("follows").select("following_id").eq("follower_id", userId).in("following_id", ids) : { data: [] };
    const followed = new Set((follows ?? []).map((row: { following_id: string }) => row.following_id));
    setMembers(rows.map((row) => ({ ...row, following: followed.has(row.id) })));
    setMemberLoading(false);
  }, [memberQuery, userId]);

  useEffect(() => { void searchMembers(); }, [searchMembers]);

  async function toggleFollow(member: Member) {
    if (!supabase) return;
    const wasFollowing = Boolean(member.following);
    const { error: followError } = wasFollowing
      ? await supabase.from("follows").delete().eq("follower_id", userId).eq("following_id", member.id)
      : await supabase.from("follows").insert({ follower_id: userId, following_id: member.id });
    if (followError) { setError(followError.message); return; }
    setMembers((items) => items.map((row) => row.id === member.id ? { ...row, following: !wasFollowing, follower_count: Math.max(0, (row.follower_count ?? 0) + (wasFollowing ? -1 : 1)) } : row));
    if (feedMode === "following") await loadPosts();
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || (!body.trim() && !mediaUrl.trim())) return;
    setBusy(true); setError("");
    const { error: publishError } = await supabase.from("posts").insert({ user_id: userId, body: body.trim(), media_url: mediaUrl.trim() || null, media_type: mediaUrl.trim() ? mediaType : null });
    if (publishError) setError(publishError.message);
    else { setBody(""); setMediaUrl(""); await loadPosts(); }
    setBusy(false);
  }

  async function toggleSaved(post: Post) {
    if (!supabase) return;
    const isSaved = savedPostIds.has(post.id);
    const { error: saveError } = isSaved
      ? await supabase.from("saved_posts").delete().eq("user_id", userId).eq("post_id", post.id)
      : await supabase.from("saved_posts").insert({ user_id: userId, post_id: post.id });
    if (saveError) { setError(saveError.message); return; }
    setSavedPostIds((current) => {
      const next = new Set(current);
      if (isSaved) next.delete(post.id); else next.add(post.id);
      return next;
    });
    if (feedMode === "saved" && isSaved) setPosts((current) => current.filter((item) => item.id !== post.id));
  }

  async function toggleLike(post: Post) {
    if (!supabase) return;
    const { error: actionError } = post.liked
      ? await supabase.from("post_likes").delete().eq("post_id", post.id).eq("user_id", userId)
      : await supabase.from("post_likes").insert({ post_id: post.id, user_id: userId });
    if (actionError) { setError(actionError.message); return; }
    setPosts((items) => items.map((item) => item.id === post.id ? { ...item, liked: !post.liked, likes_count: Math.max(0, (item.likes_count ?? 0) + (post.liked ? -1 : 1)) } : item));
  }

  async function loadComments(postId: string) {
    if (!supabase) return;
    setOpenComments((current) => current === postId ? null : postId);
    if (comments[postId]) return;
    const { data, error: commentError } = await supabase.from("post_comments").select("*").eq("post_id", postId).order("created_at", { ascending: true }).limit(100);
    if (commentError) { setError(commentError.message); return; }
    const rows = (data ?? []) as Comment[];
    const ids = [...new Set(rows.map((row) => row.user_id))];
    const { data: profiles } = ids.length ? await supabase.from("profiles").select("id,username").in("id", ids) : { data: [] };
    const names = new Map((profiles ?? []).map((p: { id: string; username: string }) => [p.id, p.username]));
    setComments((items) => ({ ...items, [postId]: rows.map((row) => ({ ...row, username: names.get(row.user_id) ?? "member" })) }));
  }

  async function addComment(event: FormEvent<HTMLFormElement>, postId: string) {
    event.preventDefault();
    const text = commentDrafts[postId]?.trim();
    if (!supabase || !text) return;
    const { data, error: commentError } = await supabase.from("post_comments").insert({ post_id: postId, user_id: userId, body: text }).select("*").single();
    if (commentError) { setError(commentError.message); return; }
    setComments((items) => ({ ...items, [postId]: [...(items[postId] ?? []), { ...(data as Comment), username: "you" }] }));
    setCommentDrafts((items) => ({ ...items, [postId]: "" }));
  }

  return <main className="feed-content">
    <div className="feed-heading">
      <div><p className="eyebrow">YOUR COMMUNITY</p><h1>Home</h1><p className="subheading">A little closer, wherever you are.</p></div>
      <div className="feed-heading-actions"><button className="notification-trigger" onClick={() => void toggleNotifications()} aria-label="Notifications">♧<span>{notifications.filter((item) => !item.read_at).length || ""}</span></button><span className="feed-mark">n.</span></div>
    </div>
    {noticeOpen && <section className="notifications-panel">
      <div className="discover-title"><div><p className="eyebrow">YOUR ACTIVITY</p><h2>Notifications</h2></div><button className="notification-refresh" onClick={() => void loadNotifications()}>Refresh</button></div>
      {noticeLoading ? <p className="discover-note">Loading…</p> : notifications.length === 0 ? <p className="discover-note">You’re all caught up.</p> : notifications.map((item) => <article className={item.read_at ? "notification-row" : "notification-row unread"} key={item.id}><span className="notification-dot" /><p><strong>@{item.actor_username}</strong> {item.kind === "follow" ? "started following you." : item.kind === "like" ? "liked your post." : "commented on your post."}<small>{new Date(item.created_at).toLocaleString()}</small></p></article>)}
    </section>}
    <div className="feed-tabs"><button className={feedMode === "for-you" ? "feed-tab active" : "feed-tab"} onClick={() => setFeedMode("for-you")}>For You</button><button className={feedMode === "following" ? "feed-tab active" : "feed-tab"} onClick={() => setFeedMode("following")}>Following</button><button className={feedMode === "saved" ? "feed-tab active" : "feed-tab"} onClick={() => setFeedMode("saved")}>Saved</button></div>
    <form className="composer" onSubmit={publish}>
      <div className="composer-top"><div className="composer-avatar">N</div><textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={2000} placeholder="What’s happening in your world?" aria-label="Post text" /></div>
      <div className="composer-tools"><input className="media-url" type="url" value={mediaUrl} onChange={(event) => setMediaUrl(event.target.value)} placeholder="Optional image/video URL" aria-label="Media URL" /><select value={mediaType} onChange={(event) => setMediaType(event.target.value as "image" | "video")} aria-label="Media type"><option value="image">Image</option><option value="video">Video</option></select><button className="primary-button" disabled={busy || (!body.trim() && !mediaUrl.trim())}>{busy ? "Publishing…" : "Publish"}</button></div>
    </form>
    {error && <p className="feed-error" role="alert">{error}</p>}
    <section className="discover-panel"><div className="discover-title"><div><p className="eyebrow">FIND YOUR PEOPLE</p><h2>Discover members</h2></div><span>{members.length} results</span></div><input className="member-search" value={memberQuery} onChange={(event) => setMemberQuery(event.target.value)} placeholder="Search by username…" aria-label="Search members" />{memberLoading ? <p className="discover-note">Searching…</p> : members.length === 0 ? <p className="discover-note">No public members found.</p> : <div className="member-list">{members.slice(0, 8).map((member) => <article className="member-row" key={member.id}><div className="post-avatar">{(member.username || "N").slice(0, 1).toUpperCase()}</div><button className="member-open" onClick={() => onOpenProfile(member.id)}><strong>{member.display_name || member.username}</strong><small>@{member.username} · {member.follower_count ?? 0} followers</small></button><button className={member.following ? "follow-button following" : "follow-button"} onClick={() => void toggleFollow(member)}>{member.following ? "Following" : "Follow"}</button></article>)}</div>}</section>
    <div className="feed-list">{loading ? <div className="feed-empty">Loading posts…</div> : posts.length === 0 ? <div className="feed-empty"><span>✳</span><h2>{feedMode === "following" ? "Your Following feed is quiet" : feedMode === "saved" ? "No saved posts yet" : "Your feed starts here"}</h2><p>{feedMode === "following" ? "Follow members above to see their posts here." : feedMode === "saved" ? "Save posts you want to find again later." : "Share a thought, a photo, or a moment. Your first post will appear here."}</p></div> : posts.map((post) => <article className="post-card" key={post.id}>
      <header className="post-author"><div className="post-avatar">{(post.username ?? "N").slice(0, 1).toUpperCase()}</div><button className="post-author-link" onClick={() => onOpenProfile(post.user_id)}><strong>{post.display_name || post.username || "Nella member"}</strong><small>@{post.username ?? "member"} · {new Date(post.created_at).toLocaleString()}</small></button></header>
      {post.body && <p className="post-body">{post.body}</p>}
      {post.media_url && (post.media_type === "video" ? <video className="post-media" src={post.media_url} controls playsInline /> : <img className="post-media" src={post.media_url} alt="Post media" loading="lazy" />)}
      <div className="post-actions"><button className={post.liked ? "liked" : ""} onClick={() => void toggleLike(post)}>♡ <span>{post.likes_count ?? 0} Like</span></button><button onClick={() => void loadComments(post.id)}>◯ <span>Comment</span></button><button className={savedPostIds.has(post.id) ? "saved" : ""} onClick={() => void toggleSaved(post)} aria-label={savedPostIds.has(post.id) ? "Unsave post" : "Save post"}>▣ <span>{savedPostIds.has(post.id) ? "Saved" : "Save"}</span></button></div>
      {openComments === post.id && <section className="comments"><div className="comment-list">{(comments[post.id] ?? []).map((comment) => <p key={comment.id}><strong>@{comment.username}</strong> {comment.body}</p>)}</div><form onSubmit={(event) => void addComment(event, post.id)}><input value={commentDrafts[post.id] ?? ""} onChange={(event) => setCommentDrafts((items) => ({ ...items, [post.id]: event.target.value }))} maxLength={1000} placeholder="Write a comment…" /><button>Send</button></form></section>}
    </article>)}</div>
  </main>;
}
