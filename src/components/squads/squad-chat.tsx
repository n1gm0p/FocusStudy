"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FocusAvatar } from "@/components/ui/focus-avatar";
import { sendSquadMessage } from "@/features/squads/actions";
import type {
  SquadMessageView,
  SquadQuotedMessage,
} from "@/features/squads/get-dojo";
import { MAX_SQUAD_MESSAGE_LENGTH } from "@/features/squads/schema";
import { cn } from "@/lib/utils";

function formatStamp(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function quotePreview(content: string, max = 80): string {
  const compact = content.replace(/\s+/g, " ").trim();

  if (compact.length <= max) {
    return compact;
  }

  return `${compact.slice(0, max - 1)}…`;
}

function authorLabel(
  message: Pick<SquadMessageView, "senderId" | "senderUsername">,
  viewerId: string,
): string {
  return message.senderId === viewerId ? "You" : `@${message.senderUsername}`;
}

export function SquadChat({
  roomId,
  viewerId,
  messages,
  onSent,
}: {
  roomId: string;
  viewerId: string;
  messages: SquadMessageView[];
  onSent: (message: SquadMessageView) => void;
}) {
  const shouldReduceMotion = useReducedMotion();
  const [content, setContent] = useState("");
  const [replyTo, setReplyTo] = useState<SquadQuotedMessage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [visible, addOptimistic] = useOptimistic(
    messages,
    (current: SquadMessageView[], next: SquadMessageView) => {
      if (current.some((row) => row.id === next.id)) {
        return current;
      }

      return [...current, next];
    },
  );
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const canSend = content.trim().length > 0 && !pending;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [visible]);

  function chooseReply(message: SquadMessageView) {
    if (message.id.startsWith("pending-")) {
      return;
    }

    setReplyTo({
      id: message.id,
      content: message.content,
      senderId: message.senderId,
      senderUsername: message.senderUsername,
      senderAvatarUrl: message.senderAvatarUrl,
    });
    composerRef.current?.focus();
  }

  function send() {
    if (!canSend) {
      return;
    }

    const next = content.trim();
    const quoted = replyTo;
    const optimistic: SquadMessageView = {
      id: `pending-${crypto.randomUUID()}`,
      roomId,
      content: next,
      createdAt: new Date().toISOString(),
      senderId: viewerId,
      senderUsername: "",
      senderAvatarUrl: null,
      author: {
        id: viewerId,
        username: "",
        avatarUrl: null,
      },
      replyTo: quoted,
    };

    setError(null);
    setContent("");

    startTransition(async () => {
      addOptimistic(optimistic);
      const result = await sendSquadMessage(roomId, next, quoted?.id);

      if (!result.ok) {
        setContent(next);
        setError(result.error ?? "Could not send");
        return;
      }

      setReplyTo(null);
      onSent(result.message);
    });
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-3">
      <p className="px-1 text-xs tracking-wide text-muted-foreground">
        Squad chat
      </p>
      <div className="flex min-h-[22rem] flex-1 flex-col rounded-2xl border border-primary/20 bg-muted/30">
        <div className="scrollbar-hidden flex max-h-[28rem] flex-1 flex-col gap-5 overflow-y-auto overscroll-y-contain px-4 py-4">
          {visible.length === 0 ? (
            <p className="text-sm text-muted-foreground">No messages yet.</p>
          ) : (
            visible.map((message) => {
              const own = message.senderId === viewerId;
              const canReply = !message.id.startsWith("pending-");

              return (
                <motion.div
                  key={message.id}
                  initial={
                    shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }
                  }
                  animate={{ opacity: 1 }}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { duration: 0.15, ease: "easeOut" }
                  }
                  className={cn(
                    "flex w-full min-w-0 gap-2",
                    own ? "justify-end" : "justify-start",
                  )}
                >
                  {!own ? (
                    <FocusAvatar
                      avatarUrl={message.senderAvatarUrl}
                      size="sm"
                      className="mt-0.5"
                    />
                  ) : null}
                  <div
                    className={cn(
                      "flex min-w-0 max-w-[85%] flex-col rounded-xl bg-background/80 px-3 py-2 ring-1 ring-border/40",
                      own && "items-end text-right",
                    )}
                  >
                    <div className="flex w-full min-w-0 items-baseline justify-between gap-3">
                      <p className="truncate text-xs tabular-nums text-muted-foreground">
                        {authorLabel(message, viewerId)}
                        {" · "}
                        {formatStamp(message.createdAt)}
                      </p>
                      {canReply ? (
                        <button
                          type="button"
                          onClick={() => chooseReply(message)}
                          className="shrink-0 text-xs text-muted-foreground transition-colors hover:text-foreground"
                        >
                          Reply
                        </button>
                      ) : null}
                    </div>
                    {message.replyTo ? (
                      <p className="mt-1 w-full border-l-2 border-primary/25 pl-2 text-left text-xs leading-relaxed text-muted-foreground">
                        <span className="block">
                          {authorLabel(message.replyTo, viewerId)}
                        </span>
                        <span className="block truncate">
                          {quotePreview(message.replyTo.content)}
                        </span>
                      </p>
                    ) : null}
                    <p
                      className={cn(
                        "mt-1 w-full break-words whitespace-pre-wrap text-left text-sm leading-relaxed",
                        own ? "text-foreground" : "text-foreground/90",
                      )}
                    >
                      {message.content}
                    </p>
                  </div>
                  {own ? (
                    <FocusAvatar
                      avatarUrl={message.senderAvatarUrl}
                      size="sm"
                      className="mt-0.5"
                    />
                  ) : null}
                </motion.div>
              );
            })
          )}
          <div ref={messagesEndRef} className="h-px w-full" />
        </div>
        <form
          className="flex flex-col gap-2 border-t border-border/50 px-3 py-3"
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
        >
          {replyTo ? (
            <div className="flex items-start gap-2 rounded-xl bg-background/70 px-3 py-2 ring-1 ring-border/50">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">
                  Replying to {authorLabel(replyTo, viewerId)}
                </p>
                <p className="truncate text-sm text-foreground/80">
                  {quotePreview(replyTo.content)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                aria-label="Cancel reply"
                className="mt-0.5 inline-flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
              >
                <X className="size-3.5" strokeWidth={1.75} />
              </button>
            </div>
          ) : null}
          <textarea
            ref={composerRef}
            value={content}
            maxLength={MAX_SQUAD_MESSAGE_LENGTH}
            rows={2}
            placeholder={
              replyTo
                ? `Reply to ${authorLabel(replyTo, viewerId)}`
                : "Message"
            }
            aria-label={
              replyTo
                ? `Reply to ${authorLabel(replyTo, viewerId)}`
                : "Message"
            }
            onChange={(event) => setContent(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && replyTo) {
                event.preventDefault();
                setReplyTo(null);
                return;
              }

              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                send();
              }
            }}
            className="min-h-[2.75rem] resize-none rounded-xl bg-background/80 px-3 py-2 text-sm leading-relaxed outline-none ring-1 ring-border/50 placeholder:text-muted-foreground/70 focus:ring-primary/25"
          />
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={!canSend}
              onMouseDown={(event) => event.preventDefault()}
              className="rounded-full px-4"
            >
              Send
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}
