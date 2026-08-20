"use client";

import { ChevronUp, Shield } from "lucide-react";
import { Fragment, useEffect, useState, useTransition } from "react";

import { ReportMenu } from "@/components/channels/report-menu";
import { isPetSpecies } from "@/components/pet/pet-avatar";
import { Button } from "@/components/ui/button";
import { FocusAvatar } from "@/components/ui/focus-avatar";
import {
  getPostComments,
  moderateContent,
  postComment,
  replyToComment,
  voteComment,
} from "@/features/channels/actions";
import type { ArticleComment } from "@/features/channels/repository";
import { MAX_COMMENT_LENGTH } from "@/features/channels/schema";
import type { PetSpecies } from "@/generated/prisma/enums";
import type { FeedCommentPayload } from "@/lib/realtime/events";
import { cn } from "@/lib/utils";

function FeedAvatar({
  avatarUrl,
  species,
}: {
  avatarUrl?: string | null;
  species: PetSpecies | null;
}) {
  return (
    <FocusAvatar avatarUrl={avatarUrl} petSpecies={species} size="sm" />
  );
}

function CommentComposer({
  value,
  pending,
  error,
  placeholder,
  onChange,
  onSubmit,
}: {
  value: string;
  pending: boolean;
  error: string | null;
  placeholder: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <input
        value={value}
        maxLength={MAX_COMMENT_LENGTH}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-10 rounded-full bg-muted/40 px-4 text-sm outline-none ring-1 ring-border/50 placeholder:text-muted-foreground/70 focus:ring-primary/25"
      />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <div className="flex justify-end">
        <Button
          type="submit"
          size="sm"
          variant="ghost"
          disabled={pending || value.trim().length === 0}
          className="rounded-full text-muted-foreground"
        >
          {pending ? "Posting…" : "Reply"}
        </Button>
      </div>
    </form>
  );
}

function CommentRow({
  comment,
  isReply,
  replyOpen,
  replyDraft,
  replyError,
  pending,
  onToggleReply,
  onReplyDraft,
  onReply,
  onVote,
  onHide,
  canReport,
}: {
  comment: ArticleComment;
  isReply: boolean;
  replyOpen: boolean;
  replyDraft: string;
  replyError: string | null;
  pending: boolean;
  onToggleReply: () => void;
  onReplyDraft: (value: string) => void;
  onReply: () => void;
  onVote: () => void;
  onHide?: () => void;
  canReport: boolean;
}) {
  return (
    <li className={cn("flex gap-2.5 py-2.5", isReply && "ml-8 border-l border-border/60 pl-3")}>
      <FeedAvatar
        avatarUrl={comment.authorAvatarUrl}
        species={comment.authorPetSpecies}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <p className="min-w-0 flex-1 text-xs text-muted-foreground">
            @{comment.authorUsername}
          </p>
          {canReport ? <ReportMenu type="comment" id={comment.id} /> : null}
        </div>
        <p className="mt-0.5 text-sm leading-relaxed break-words whitespace-pre-wrap">
          {comment.content}
        </p>
        <div className="mt-1.5 flex items-center gap-3">
          <button
            type="button"
            onClick={onVote}
            aria-pressed={comment.viewerVoted}
            aria-label="Helpful"
            className={cn(
              "inline-flex items-center gap-0.5 text-xs transition-colors",
              comment.viewerVoted
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <ChevronUp className="size-3.5" strokeWidth={1.75} />
            {comment.upvoteCount}
          </button>
          <button
            type="button"
            onClick={onToggleReply}
            className="text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            Reply
          </button>
          {onHide ? (
            <button
              type="button"
              onClick={onHide}
              aria-label="Hide"
              className="inline-flex items-center text-muted-foreground transition-colors hover:text-foreground"
            >
              <Shield className="size-3.5" strokeWidth={1.75} />
            </button>
          ) : null}
        </div>
        {replyOpen ? (
          <div className="mt-2">
            <CommentComposer
              value={replyDraft}
              pending={pending}
              error={replyError}
              placeholder="Write a reply"
              onChange={onReplyDraft}
              onSubmit={onReply}
            />
          </div>
        ) : null}
      </div>
    </li>
  );
}

function insertLiveComment(
  comments: ArticleComment[],
  incoming: ArticleComment,
): ArticleComment[] {
  const exists = comments.some(
    (comment) =>
      comment.id === incoming.id ||
      comment.replies.some((reply) => reply.id === incoming.id),
  );

  if (exists) {
    return comments;
  }

  if (!incoming.parentId) {
    return [...comments, incoming];
  }

  return comments.map((comment) =>
    comment.id === incoming.parentId
      ? { ...comment, replies: [...comment.replies, incoming] }
      : comment,
  );
}

function toThreadComment(comment: FeedCommentPayload): ArticleComment {
  return {
    id: comment.id,
    content: comment.content,
    createdAt: comment.createdAt,
    authorId: comment.authorId,
    authorUsername: comment.authorUsername,
    authorAvatarUrl: comment.authorAvatarUrl,
    authorPetSpecies: isPetSpecies(comment.authorPetSpecies)
      ? comment.authorPetSpecies
      : null,
    parentId: comment.parentId,
    upvoteCount: comment.upvoteCount,
    viewerVoted: false,
    replies: [],
  };
}

function mergeLiveComments(
  comments: ArticleComment[],
  liveComments: FeedCommentPayload[],
): ArticleComment[] {
  return liveComments.reduce(
    (current, incoming) =>
      insertLiveComment(current, toThreadComment(incoming)),
    comments,
  );
}

function mergeRoots(
  existing: ArticleComment[],
  incoming: ArticleComment[],
): ArticleComment[] {
  const ids = new Set(existing.map((comment) => comment.id));
  const added = incoming.filter((comment) => !ids.has(comment.id));

  if (added.length === 0) {
    return existing;
  }

  return [...existing, ...added];
}

function patchVote(
  comments: ArticleComment[],
  commentId: string,
  voted: boolean,
  upvoteCount: number,
): ArticleComment[] {
  return comments.map((comment) => {
    if (comment.id === commentId) {
      return { ...comment, viewerVoted: voted, upvoteCount };
    }

    return {
      ...comment,
      replies: comment.replies.map((reply) =>
        reply.id === commentId
          ? { ...reply, viewerVoted: voted, upvoteCount }
          : reply,
      ),
    };
  });
}

function withoutComment(
  comments: ArticleComment[],
  commentId: string,
): ArticleComment[] {
  return comments
    .filter((comment) => comment.id !== commentId)
    .map((comment) => ({
      ...comment,
      replies: comment.replies.filter((reply) => reply.id !== commentId),
    }));
}

function QuietTextButton({
  children,
  disabled,
  onClick,
}: {
  children: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="text-sm text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60"
    >
      {children}
    </button>
  );
}

export function CommentThread({
  postId,
  viewerId,
  canModerate = false,
  liveComments = [],
  onHideAll,
  onInvalidate,
}: {
  postId: string;
  viewerId: string;
  canModerate?: boolean;
  liveComments?: FeedCommentPayload[];
  onHideAll: () => void;
  onInvalidate?: () => void;
}) {
  const [comments, setComments] = useState<ArticleComment[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasFetched, setHasFetched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [draft, setDraft] = useState("");
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (hasFetched) {
      return;
    }

    let cancelled = false;

    void (async () => {
      setLoading(true);
      const result = await getPostComments(postId);

      if (cancelled) {
        return;
      }

      setLoading(false);

      if (!result.ok) {
        setError(result.error ?? "Could not load comments");
        return;
      }

      setHasFetched(true);
      setNextCursor(result.nextCursor);
      setComments(result.comments);
    })();

    return () => {
      cancelled = true;
    };
  }, [hasFetched, postId]);

  function sendRoot() {
    const content = draft.trim();

    if (!content || pending) {
      return;
    }

    setError(null);
    setDraft("");

    startTransition(async () => {
      const result = await postComment(postId, content);

      if (!result.ok) {
        setError(result.error ?? "Could not comment");
        setDraft(content);
        return;
      }

      if (!result.comment) {
        return;
      }

      const comment = result.comment;
      setComments((current) => insertLiveComment(current, comment));
    });
  }

  function sendReply(parentId: string) {
    const content = replyDraft.trim();

    if (!content || pending) {
      return;
    }

    setError(null);
    setReplyDraft("");
    setReplyToId(null);

    startTransition(async () => {
      const result = await replyToComment(parentId, content);

      if (!result.ok) {
        setError(result.error ?? "Could not comment");
        setReplyDraft(content);
        setReplyToId(parentId);
        return;
      }

      if (!result.comment) {
        return;
      }

      const comment = result.comment;
      setComments((current) => insertLiveComment(current, comment));
    });
  }

  function vote(commentId: string) {
    if (pending) {
      return;
    }

    startTransition(async () => {
      const result = await voteComment(commentId);
      const voted = result.voted;
      const upvoteCount = result.upvoteCount;

      if (!result.ok || voted === undefined || upvoteCount === undefined) {
        setError(result.error ?? "Could not vote");
        return;
      }

      setComments((current) =>
        patchVote(current, commentId, voted, upvoteCount),
      );
    });
  }

  function hideComment(id: string) {
    if (pending) {
      return;
    }

    startTransition(async () => {
      const result = await moderateContent("comment", id);

      if (!result.ok) {
        setError(result.error ?? "Could not hide");
        return;
      }

      setComments((current) => withoutComment(current, id));
      onInvalidate?.();
    });
  }

  function loadMore() {
    if (!nextCursor || loadingMore) {
      return;
    }

    setLoadingMore(true);
    setError(null);

    void (async () => {
      const result = await getPostComments(postId, nextCursor);
      setLoadingMore(false);

      if (!result.ok) {
        setError(result.error ?? "Could not load comments");
        return;
      }

      setNextCursor(result.nextCursor);
      setComments((current) => mergeRoots(current, result.comments));
    })();
  }

  const thread = mergeLiveComments(comments, liveComments);

  return (
    <div className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 motion-safe:duration-200">
      {thread.length > 0 ? (
        <ul className="flex flex-col">
          {thread.map((comment) => (
            <Fragment key={comment.id}>
              <CommentRow
                comment={comment}
                isReply={false}
                replyOpen={replyToId === comment.id}
                replyDraft={replyDraft}
                replyError={replyToId === comment.id ? error : null}
                pending={pending}
                onToggleReply={() => {
                  setError(null);
                  setReplyToId((current) =>
                    current === comment.id ? null : comment.id,
                  );
                  setReplyDraft("");
                }}
                onReplyDraft={setReplyDraft}
                onReply={() => sendReply(comment.id)}
                onVote={() => vote(comment.id)}
                onHide={
                  canModerate ? () => hideComment(comment.id) : undefined
                }
                canReport={comment.authorId !== viewerId}
              />
              {comment.replies.map((reply) => (
                <CommentRow
                  key={reply.id}
                  comment={reply}
                  isReply
                  replyOpen={replyToId === reply.id}
                  replyDraft={replyDraft}
                  replyError={replyToId === reply.id ? error : null}
                  pending={pending}
                  onToggleReply={() => {
                    setError(null);
                    setReplyToId((current) =>
                      current === reply.id ? null : reply.id,
                    );
                    setReplyDraft("");
                  }}
                  onReplyDraft={setReplyDraft}
                  onReply={() => sendReply(reply.id)}
                  onVote={() => vote(reply.id)}
                  onHide={
                    canModerate ? () => hideComment(reply.id) : undefined
                  }
                  canReport={reply.authorId !== viewerId}
                />
              ))}
            </Fragment>
          ))}
        </ul>
      ) : null}

      {loading && !hasFetched ? (
        <p className="text-xs text-muted-foreground">Loading…</p>
      ) : null}

      <div className="mt-2 flex flex-wrap items-center gap-4">
        {hasFetched && nextCursor ? (
          <QuietTextButton disabled={loadingMore} onClick={loadMore}>
            {loadingMore ? "Loading…" : "Load more"}
          </QuietTextButton>
        ) : null}
        <QuietTextButton onClick={onHideAll}>Hide all</QuietTextButton>
      </div>

      <div className="mt-3">
        <CommentComposer
          value={draft}
          pending={pending}
          error={replyToId ? null : error}
          placeholder="Write a comment"
          onChange={setDraft}
          onSubmit={sendRoot}
        />
      </div>
    </div>
  );
}
