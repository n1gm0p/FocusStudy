"use client";

import { Eye, MessageCircle, Shield, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  useSyncExternalStore,
  type MouseEvent,
} from "react";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";

import { CommentThread } from "@/components/channels/comment-thread";
import { LikeButton } from "@/components/channels/like-button";
import { ReportMenu } from "@/components/channels/report-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FocusAvatar } from "@/components/ui/focus-avatar";
import {
  deletePostAction,
  moderateContent,
  recordPostView,
} from "@/features/channels/actions";
import type { FeedPost } from "@/features/channels/get-channels";
import type { FeedCommentPayload } from "@/lib/realtime/events";
import { formatTimeAgo } from "@/lib/time-ago";
import { cn } from "@/lib/utils";

const READ_MORE_CHAR_LIMIT = 300;

function subscribeNoop() {
  return () => {};
}

function useTimeAgo(iso: string): string {
  return useSyncExternalStore(
    subscribeNoop,
    () => formatTimeAgo(iso, Date.now()),
    () => "",
  );
}

export function FeedPostCard({
  post,
  viewerId,
  channelOwnerId,
  onInvalidate,
  canModerate = false,
  liveComments = [],
}: {
  post: FeedPost;
  viewerId: string;
  /** Channel creator; required for owner delete rights. */
  channelOwnerId?: string;
  onInvalidate?: () => void;
  canModerate?: boolean;
  liveComments?: FeedCommentPayload[];
}) {
  const router = useRouter();
  const [isCommentsOpen, setIsCommentsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isRemoved, setIsRemoved] = useState(false);
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const timeAgo = useTimeAgo(post.createdAt);
  const needsReadMore = post.content.length > READ_MORE_CHAR_LIMIT;
  const cardRef = useRef<HTMLElement>(null);
  const carouselRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hasDragged, setHasDragged] = useState(false);
  const isDraggingRef = useRef(false);
  const startXRef = useRef(0);
  const scrollLeftRef = useRef(0);

  useEffect(() => {
    const node = cardRef.current;

    if (!node) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) {
          return;
        }

        observer.disconnect();
        void recordPostView(post.id);
      },
      { threshold: 0.4 },
    );

    observer.observe(node);

    return () => observer.disconnect();
  }, [post.id]);

  useEffect(() => {
    if (!fullscreenImage) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setFullscreenImage(null);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreenImage]);

  function refreshFeed() {
    router.refresh();
    onInvalidate?.();
  }

  function hidePost() {
    if (pending) {
      return;
    }

    startTransition(async () => {
      const result = await moderateContent("post", post.id);

      if (!result.ok) {
        setError(result.error ?? "Could not hide");
        return;
      }

      refreshFeed();
    });
  }

  function deletePost() {
    if (pending) {
      return;
    }

    startTransition(async () => {
      try {
        const result = await deletePostAction(post.id);

        if (!result.ok) {
          toast.error(result.error ?? "Could not delete post");
          return;
        }

        setIsRemoved(true);
        toast.success("Post deleted");
        refreshFeed();
      } catch {
        toast.error("Could not delete post");
      }
    });
  }

  function handleImageClick(url: string) {
    if (!hasDragged) {
      setFullscreenImage(url);
    }
  }

  function onCarouselMouseDown(event: MouseEvent<HTMLDivElement>) {
    const node = carouselRef.current;

    if (!node) {
      return;
    }

    const nextStartX = event.pageX - node.offsetLeft;
    const nextScrollLeft = node.scrollLeft;

    isDraggingRef.current = true;
    startXRef.current = nextStartX;
    scrollLeftRef.current = nextScrollLeft;
    setIsDragging(true);
    setHasDragged(false);
  }

  function onCarouselMouseUp() {
    isDraggingRef.current = false;
    setIsDragging(false);
  }

  function onCarouselMouseLeave() {
    isDraggingRef.current = false;
    setIsDragging(false);
  }

  function onCarouselMouseMove(event: MouseEvent<HTMLDivElement>) {
    if (!isDraggingRef.current) {
      return;
    }

    const node = carouselRef.current;

    if (!node) {
      return;
    }

    event.preventDefault();
    const x = event.pageX - node.offsetLeft;
    const walk = x - startXRef.current;

    if (Math.abs(walk) > 5) {
      setHasDragged(true);
    }

    node.scrollLeft = scrollLeftRef.current - walk;
  }

  if (isRemoved) {
    return null;
  }

  const count = post.commentCount;
  const canReportPost = post.authorId !== viewerId;
  const canDelete =
    viewerId === post.authorId ||
    (channelOwnerId != null && viewerId === channelOwnerId);
  const images = post.imageUrls ?? [];

  return (
    <article
      ref={cardRef}
      className="flex gap-3 border-b border-border bg-transparent py-4 transition-colors hover:bg-muted/10 sm:p-4"
    >
      <FocusAvatar
        avatarUrl={post.authorAvatarUrl}
        petSpecies={post.authorPetSpecies}
        size="sm"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 text-sm leading-5">
            <span className="font-bold">{post.authorUsername}</span>
            {post.isFeynman ? (
              <span className="text-muted-foreground"> · Feynman</span>
            ) : null}
          </p>
          <div className="flex shrink-0 items-center">
            <time
              dateTime={post.createdAt}
              suppressHydrationWarning
              className="text-xs leading-none text-muted-foreground/40"
            >
              {timeAgo}
            </time>
            {canDelete ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <button
                    type="button"
                    aria-label="Delete post"
                    className="-mr-1 inline-flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" strokeWidth={1.75} />
                  </button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete post?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Are you sure you want to delete this post? This action
                      cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="pill"
                        className="flex-1"
                      >
                        Cancel
                      </Button>
                    </AlertDialogCancel>
                    <AlertDialogAction asChild>
                      <Button
                        type="button"
                        variant="destructive"
                        size="pill"
                        className="flex-1"
                        disabled={pending}
                        onClick={deletePost}
                      >
                        {pending ? "Deleting…" : "Delete"}
                      </Button>
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
            {canReportPost ? <ReportMenu type="post" id={post.id} /> : null}
          </div>
        </div>

        {post.title ? (
          <p className="mt-1 text-sm font-medium tracking-tight">{post.title}</p>
        ) : null}

        {post.content ? (
          <div className="mt-1">
            <div
              className={cn(
                "prose prose-sm dark:prose-invert relative max-w-none overflow-hidden break-words text-foreground/90 transition-all duration-300",
                !isExpanded && needsReadMore && "line-clamp-6",
              )}
            >
              <ReactMarkdown>{post.content}</ReactMarkdown>
            </div>
            {needsReadMore ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setIsExpanded((value) => !value);
                }}
                className="mt-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {isExpanded ? "Show less" : "Read more..."}
              </button>
            ) : null}
          </div>
        ) : null}

        {post.tags.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {post.tags.map((tag) => (
              <li
                key={tag}
                className="rounded-full bg-muted/60 px-2 py-0.5 text-xs text-muted-foreground"
              >
                {tag}
              </li>
            ))}
          </ul>
        ) : null}

        {images.length > 0 ? (
          <div
            ref={carouselRef}
            onMouseDown={onCarouselMouseDown}
            onMouseUp={onCarouselMouseUp}
            onMouseLeave={onCarouselMouseLeave}
            onMouseMove={onCarouselMouseMove}
            className={cn(
              "mt-3 flex w-full gap-1 overflow-x-auto scrollbar-hide select-none",
              isDragging
                ? "cursor-grabbing snap-none"
                : "cursor-grab snap-x snap-mandatory",
            )}
          >
            {images.map((url, index) => (
              <button
                key={`${post.id}-img-${index}`}
                type="button"
                onClick={() => handleImageClick(url)}
                aria-label={`View photo ${index + 1}`}
                className="relative aspect-[4/5] w-[85%] shrink-0 snap-center overflow-hidden rounded-md border border-border bg-muted sm:aspect-video sm:w-[70%]"
              >
                {/* Data URLs skip next/image; img is the supported MVP path. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt=""
                  draggable={false}
                  className="pointer-events-none h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        ) : null}

        <div className="mt-3 flex gap-6 text-muted-foreground">
          <LikeButton
            postId={post.id}
            initialHasLiked={post.viewerLiked}
            initialLikes={post.likeCount}
          />
          <button
            type="button"
            onClick={() => setIsCommentsOpen((value) => !value)}
            aria-expanded={isCommentsOpen}
            aria-label={count === 1 ? "1 comment" : `${count} comments`}
            className="inline-flex items-center gap-1.5 text-xs transition-colors hover:text-foreground"
          >
            <MessageCircle className="size-4" strokeWidth={1.75} />
            {count > 0 ? count : null}
          </button>
          <span
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground/60"
            aria-label={`${post.viewCount} views`}
          >
            <Eye className="size-4" strokeWidth={1.75} />
            {post.viewCount}
          </span>
          {canModerate ? (
            <button
              type="button"
              onClick={hidePost}
              aria-label="Hide"
              className="inline-flex items-center transition-colors hover:text-foreground"
            >
              <Shield className="size-4" strokeWidth={1.75} />
            </button>
          ) : null}
        </div>

        {error ? (
          <p className="mt-2 text-sm text-destructive">{error}</p>
        ) : null}

        {isCommentsOpen ? (
          <div className="mt-4">
            <CommentThread
              postId={post.id}
              viewerId={viewerId}
              canModerate={canModerate}
              liveComments={liveComments}
              onHideAll={() => setIsCommentsOpen(false)}
              onInvalidate={onInvalidate}
            />
          </div>
        ) : null}
      </div>

      {fullscreenImage ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen photo"
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setFullscreenImage(null)}
        >
          <button
            type="button"
            aria-label="Close"
            onClick={() => setFullscreenImage(null)}
            className="absolute top-4 right-4 inline-flex size-10 items-center justify-center rounded-full text-white/70 transition-colors hover:text-white"
          >
            <X className="size-5" strokeWidth={1.75} />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={fullscreenImage}
            alt=""
            className="max-h-full max-w-full object-contain"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      ) : null}
    </article>
  );
}
