import { useCallback, useRef, useState, type FormEvent } from "react";
import { api } from "../api/client";
import { useBrowseResults } from "../api/useBrowseResults";
import type { SabhaComment } from "../types";
import { BrowseStatus } from "./BrowseStatus";

const commentDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function SabhaDiscussion({ postId, onVisitProfile }: {
  postId: string;
  onVisitProfile: (slug: string) => void;
}) {
  const [replyTo, setReplyTo] = useState<SabhaComment | null>(null);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const submitLock = useRef(false);

  const loadComments = useCallback(async (signal: AbortSignal) => {
    const response = await api.listPostComments(postId, signal);
    return response.comments;
  }, [postId]);
  const loadProfiles = useCallback(async (signal: AbortSignal) => {
    const response = await api.listPublishingProfiles(signal);
    return response.sites;
  }, []);
  const comments = useBrowseResults(loadComments, 0);
  const profiles = useBrowseResults(loadProfiles, 0);
  const readyProfiles = profiles.result.status === "ready" ? profiles.result.items : [];
  const readyComments = comments.result.status === "ready" ? comments.result.items : [];

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitLock.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const body = String(fields.get("body") || "").trim();
    if (!body) {
      setError("Enter a comment.");
      return;
    }
    submitLock.current = true;
    setSending(true);
    setError("");
    setNotice("");
    try {
      await api.addPostComment(postId, {
        profile_slug: String(fields.get("profile_slug") || ""),
        body,
        parent_id: replyTo?.id,
      });
      form.reset();
      setNotice(replyTo ? "Reply posted." : "Comment posted.");
      setReplyTo(null);
      comments.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not publish your comment.");
    } finally {
      submitLock.current = false;
      setSending(false);
    }
  };

  const commentBody = (comment: SabhaComment) => (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <button type="button" className="font-semibold hover:underline" onClick={() => onVisitProfile(comment.profile_slug)}>
          {comment.trade_name}
        </button>
        <time className="text-xs text-[var(--ink-muted)]" dateTime={comment.created_at}>
          {commentDate.format(new Date(comment.created_at))}
        </time>
      </div>
      <p className="mt-1 whitespace-pre-wrap break-words">{comment.body}</p>
    </>
  );

  return (
    <section aria-label="Post discussion" className="space-y-4 rounded-[var(--panel-radius)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5">
      <h2 className="font-heading text-lg font-bold">Discussion</h2>
      {readyProfiles.length > 0 && (
        <form onSubmit={submit} className="space-y-3">
          <label className="flex flex-wrap items-center gap-2 text-sm">
            Commenting as
            <select name="profile_slug" required className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-1.5">
              {readyProfiles.map((profile) => <option key={profile.slug} value={profile.slug}>{profile.trade_name}</option>)}
            </select>
          </label>
          {replyTo && (
            <div className="flex flex-wrap gap-2 text-sm">
              <span>Replying to {replyTo.trade_name}</span>
              <button type="button" onClick={() => setReplyTo(null)} className="underline">Cancel reply</button>
            </div>
          )}
          <label className="grid gap-1 text-sm">
            {replyTo ? "Write a reply" : "Write a comment"}
            <textarea ref={input} name="body" required maxLength={1500} rows={3}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] p-3" />
          </label>
          <button disabled={sending} className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)]">
            {sending ? "Posting…" : replyTo ? "Post reply" : "Post comment"}
          </button>
        </form>
      )}
      {profiles.result.status === "error" && <BrowseStatus message="Could not load your publishing profiles." retry={profiles.reload} />}
      {profiles.result.status === "ready" && !readyProfiles.length && (
        <p className="text-sm text-[var(--ink-muted)]">Create or claim a business or professional listing to comment.</p>
      )}
      {notice && <p role="status" className="text-sm text-[var(--ok)]">{notice}</p>}
      {error && <p role="alert" className="text-sm text-[var(--bad)]">{error}</p>}
      {comments.result.status === "loading" && <BrowseStatus message="Loading discussion…" />}
      {comments.result.status === "error" && <BrowseStatus message="Could not load the discussion." retry={comments.reload} />}
      {comments.result.status === "ready" && !readyComments.length && <BrowseStatus message="No comments yet." />}
      <div className="space-y-3 text-sm">
        {readyComments.filter((comment) => !comment.parent_id).map((comment) => (
          <article key={comment.id} className="rounded-xl border border-[var(--border-subtle)] p-3">
            {commentBody(comment)}
            {readyProfiles.length > 0 && (
              <button type="button" onClick={() => {
                setReplyTo(comment);
                input.current?.focus();
              }} className="mt-2 text-xs font-semibold underline">Reply</button>
            )}
            {readyComments.filter((reply) => reply.parent_id === comment.id).reverse().map((reply) => (
              <div key={reply.id} className="mt-3 ml-2 border-l border-[var(--border-subtle)] pl-3">
                {commentBody(reply)}
              </div>
            ))}
          </article>
        ))}
      </div>
    </section>
  );
}
