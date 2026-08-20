"use client";

import { Heart } from "lucide-react";
import { useState } from "react";

import { togglePostLike } from "@/features/channels/actions";
import { cn } from "@/lib/utils";

export function LikeButton({
  postId,
  initialHasLiked,
  initialLikes,
}: {
  postId: string;
  initialHasLiked: boolean;
  initialLikes: number;
}) {
  const [isLiked, setIsLiked] = useState(initialHasLiked);
  const [countOffset, setCountOffset] = useState(0);
  const [seenLikes, setSeenLikes] = useState(initialLikes);

  if (initialLikes !== seenLikes) {
    setSeenLikes(initialLikes);
    setCountOffset(0);
  }

  const likeCount = initialLikes + countOffset;

  function onClick() {
    const nextLiked = !isLiked;
    setIsLiked(nextLiked);
    setCountOffset((offset) => offset + (nextLiked ? 1 : -1));

    const revert = () => {
      setIsLiked(!nextLiked);
      setCountOffset((offset) => offset + (nextLiked ? -1 : 1));
    };

    void togglePostLike(postId).then((result) => {
      if (!result.ok) {
        revert();
      }
    }, revert);
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isLiked}
      aria-label={isLiked ? "Unlike" : "Like"}
      className={cn(
        "inline-flex items-center gap-1.5 text-xs transition-colors",
        isLiked
          ? "text-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Heart
        className={cn("size-4", isLiked && "fill-foreground")}
        strokeWidth={1.75}
      />
      {likeCount > 0 ? likeCount : null}
    </button>
  );
}
