import { FormEvent, useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Post = { id: string; user_id: string; body: string; media_url: string | null; media_type: "image" | "video" | null; created_at: string; likes_count?: number; liked?: boolean; username?: string; display_name?: string };
type Comment = { id: string; post_id: string; user_id: string; body: string; created_at: string; username?: string };

export function FeedPanel({ userId }: { userId: string }) {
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

  const loadPosts = useCallback(async () => {
    if (!supabase) return;
    setLoading(true); setError("");
    const { data, error: loadError } = await supabase.from("posts").select("*").order("created_at", { ascending: false }).limit(50);
    if (loadError) { setError(loadError.message.includes("does not exist") ? "Posts database is not installed yet. Apply migration 002_posts.sql." : loadError.message); setLoading(false); return; }
    const rows = (data ?? []) as Post[];
    const ids = [...new Set(rows.map((post) => post.user_id))];
    const { data: profiles } = ids.length ? await supabase.from("profiles").select("id,username,display_name").in("id", ids) : { data: [] };
    const profileMap = new Map((profiles ?? []).map((p: {id:string;username:string;display_name:string}) => [p.id,p]));
    const postIds = rows.map((post) => post.id);
    const [{ data: likes }, { data: mine }] = postIds.length ? await Promise.all([
      supabase.from("post_likes").select("post_id").in("post_id", postIds),
      supabase.from("post_likes").select("post_id").eq("user_id", userId).in("post_id", postIds)
    ]) : [{data:[]},{data:[]}];
    const counts = new Map<string, number>();
    (likes ?? []).forEach((like: {post_id:string}) => counts.set(like.post_id, (counts.get(like.post_id) ?? 0) + 1));
    const mineSet = new Set((mine ?? []).map((like: {post_id:string}) => like.post_id));
    setPosts(rows.map((post) => ({...post, ...(profileMap.get(post.user_id) ?? {}), likes_count: counts.get(post.id) ?? 0, liked: mineSet.has(post.id)})));
    setLoading(false);
  }, [userId]);

  useEffect(() => { void loadPosts(); }, [loadPosts]);

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || (!body.trim() && !mediaUrl.trim())) return;
    setBusy(true); setError("");
    const { error: publishError } = await supabase.from("posts").insert({ user_id: userId, body: body.trim(), media_url: mediaUrl.trim() || null, media_type: mediaUrl.trim() ? mediaType : null });
    if (publishError) setError(publishError.message);
    else { setBody(""); setMediaUrl(""); await loadPosts(); }
    setBusy(false);
  }

  async function toggleLike(post: Post) {
    if (!supabase) return;
    if (post.liked) {
      const { error: actionError } = await supabase.from("post_likes").delete().eq("post_id", post.id).eq("user_id", userId);
      if (actionError) { setError(actionError.message); return; }
    } else {
      const { error: actionError } = await supabase.from("post_likes").insert({ post_id: post.id, user_id: userId });
      if (actionError) { setError(actionError.message); return; }
    }
    setPosts((current) => current.map((item) => item.id === post.id ? {...item, liked: !post.liked, likes_count: Math.max(0, (item.likes_count ?? 0) + (post.liked ? -1 : 1))} : item));
  }

  async function loadComments(postId: string) {
    if (!supabase) return;
    setOpenComments(openComments === postId ? null : postId);
    if (comments[postId]) return;
    const { data, error: commentError } = await supabase.from("post_comments").select("*").eq("post_id", postId).order("created_at", {ascending:true}).limit(100);
    if (commentError) { setError(commentError.message); return; }
    const rows = (data ?? []) as Comment[];
    const ids = [...new Set(rows.map((row) => row.user_id))];
    const { data: profiles } = ids.length ? await supabase.from("profiles").select("id,username").in("id", ids) : {data:[]};
    const names = new Map((profiles ?? []).map((p: {id:string;username:string}) => [p.id,p.username]));
    setComments((current) => ({...current, [postId]: rows.map((row) => ({...row, username:names.get(row.user_id) ?? "member"}))}));
  }

  async function addComment(event: FormEvent<HTMLFormElement>, postId: string) {
    event.preventDefault();
    if (!supabase || !commentDrafts[postId]?.trim()) return;
    const { data, error: commentError } = await supabase.from("post_comments").insert({post_id:postId,user_id:userId,body:commentDrafts[postId].trim()}).select("*").single();
    if (commentError) { setError(commentError.message); return; }
    setComments((current) => ({...current,[postId]:[...(current[postId] ?? []),{...(data as Comment),username:"you"}]}));
    setCommentDrafts((current) => ({...current,[postId]:""}));
  }

  return <main className="feed-content">
    <div className="feed-heading"><div><p className="eyebrow">YOUR COMMUNITY</p><h1>Home</h1><p className="subheading">A little closer, wherever you are.</p></div><span className="feed-mark">n.</span></div>
    <form className="composer" onSubmit={publish}>
      <div className="composer-top"><div className="composer-avatar">N</div><textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} placeholder="What’s happening in your world?" aria-label="Post text" /></div>
      <div className="composer-tools"><input className="media-url" type="url" value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} placeholder="Optional image/video URL" aria-label="Media URL" /><select value={mediaType} onChange={(e) => setMediaType(e.target.value as "image" | "video")} aria-label="Media type"><option value="image">Image</option><option value="video">Video</option></select><button className="primary-button" disabled={busy || (!body.trim() && !mediaUrl.trim())}>{busy ? "Publishing…" : "Publish"}</button></div>
    </form>
    {error && <p className="feed-error" role="alert">{error}</p>}
    <div className="feed-list">{loading ? <div className="feed-empty">Loading posts…</div> : posts.length === 0 ? <div className="feed-empty"><span>✳</span><h2>Your feed starts here</h2><p>Share a thought, a photo, or a moment. Your first post will appear here.</p></div> : posts.map((post) => <article className="post-card" key={post.id}>
      <header className="post-author"><div className="post-avatar">{(post.username ?? "N").slice(0,1).toUpperCase()}</div><div><strong>{post.display_name || post.username || "Nella member"}</strong><small>@{post.username ?? "member"} · {new Date(post.created_at).toLocaleString()}</small></div></header>
      {post.body && <p className="post-body">{post.body}</p>}
      {post.media_url && (post.media_type === "video" ? <video className="post-media" src={post.media_url} controls playsInline /> : <img className="post-media" src={post.media_url} alt="Post media" loading="lazy" />)}
      <div className="post-actions"><button className={post.liked ? "liked" : ""} onClick={() => void toggleLike(post)}>♡ <span>{post.likes_count ?? 0} Like</span></button><button onClick={() => void loadComments(post.id)}>◯ <span>Comment</span></button></div>
      {openComments === post.id && <section className="comments"><div className="comment-list">{(comments[post.id] ?? []).map((comment) => <p key={comment.id}><strong>@{comment.username}</strong> {comment.body}</p>)}</div><form onSubmit={(e) => void addComment(e,post.id)}><input value={commentDrafts[post.id] ?? ""} onChange={(e) => setCommentDrafts((current) => ({...current,[post.id]:e.target.value}))} maxLength={1000} placeholder="Write a comment…" /><button>Send</button></form></section>}
    </article>)}</div>
  </main>;
}
