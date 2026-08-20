"use client";

import { useState } from "react";

import { FeedPostCard } from "@/components/channels/feed-post";
import { PostCategoryChips } from "@/components/channels/post-category-chips";
import { EmptyState } from "@/components/layout/empty-state";
import { isPetSpecies } from "@/components/pet/pet-avatar";
import type { PostCategory } from "@/config/categories";
import type { FeedPost } from "@/features/channels/get-channels";
import type {
  FeedCommentPayload,
  FeedPostPayload,
} from "@/lib/realtime/events";
import { useFeedSocket } from "@/lib/realtime/use-feed-socket";

export function LiveFeed({
  channelId,
  initialPosts,
  viewerId,
  channelOwnerId,
  tab,
  onInvalidate,
  canModerate,
}: {
  channelId: string;
  initialPosts: FeedPost[];
  viewerId: string;
  channelOwnerId: string;
  tab: "feed" | "feynman";
  onInvalidate?: () => void;
  canModerate?: boolean;
}) {
  const [posts, setPosts] = useState(initialPosts);
  const [prevInitial, setPrevInitial] = useState(initialPosts);
  const [selectedTags, setSelectedTags] = useState<PostCategory[]>([]);
  const [incomingByPost, setIncomingByPost] = useState<
    Record<string, FeedCommentPayload[]>
  >({});

  if (initialPosts !== prevInitial) {
    setPrevInitial(initialPosts);
    setPosts(initialPosts);
    setIncomingByPost({});
  }

  useFeedSocket(channelId, {
    onNewPost: ({ post }) => {
      setPosts((current) => {
        if (current.some((item) => item.id === post.id)) {
          return current;
        }

        return [toLivePost(post, viewerId), ...current];
      });
    },
    onUpdateMetrics: ({ postId, likesCount, viewsCount }) => {
      setPosts((current) =>
        current.map((item) => {
          if (item.id !== postId) {
            return item;
          }

          return {
            ...item,
            likeCount: likesCount ?? item.likeCount,
            viewCount: viewsCount ?? item.viewCount,
          };
        }),
      );
    },
    onNewComment: (payload) => {
      setIncomingByPost((current) => {
        const list = current[payload.postId] ?? [];

        if (list.some((item) => item.id === payload.newComment.id)) {
          return current;
        }

        return {
          ...current,
          [payload.postId]: [...list, payload.newComment],
        };
      });
      setPosts((current) =>
        current.map((item) =>
          item.id === payload.postId
            ? { ...item, commentCount: payload.commentsCount }
            : item,
        ),
      );
    },
  });

  const visiblePosts = posts.filter((post) => {
    if (tab === "feynman" ? !post.isFeynman : post.isFeynman) {
      return false;
    }

    if (selectedTags.length === 0) {
      return true;
    }

    return selectedTags.some((tag) => post.tags.includes(tag));
  });

  return (
    <div>
      <PostCategoryChips
        selected={selectedTags}
        showAll
        className="mt-6 flex-nowrap gap-2 overflow-x-auto px-0.5 py-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onClear={() => setSelectedTags([])}
        onToggle={(tag) =>
          setSelectedTags((current) =>
            current.includes(tag)
              ? current.filter((value) => value !== tag)
              : [...current, tag],
          )
        }
      />

      {visiblePosts.length === 0 ? (
        <div className="pt-16">
          <EmptyState>
            {selectedTags.length > 0
              ? "No posts with these tags."
              : tab === "feynman"
                ? "No Feynman notes yet."
                : "No posts yet."}
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-2">
          {visiblePosts.map((post) => (
            <li key={post.id}>
              <FeedPostCard
                post={post}
                viewerId={viewerId}
                channelOwnerId={channelOwnerId}
                onInvalidate={onInvalidate}
                canModerate={canModerate}
                liveComments={incomingByPost[post.id] ?? []}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function toLivePost(post: FeedPostPayload, viewerId: string): FeedPost {
  return {
    id: post.id,
    title: post.title,
    content: post.content,
    imageUrls: post.imageUrls ?? [],
    createdAt: post.createdAt,
    authorId: post.authorId,
    authorUsername: post.authorUsername,
    authorAvatarUrl: post.authorAvatarUrl,
    authorPetSpecies: isPetSpecies(post.authorPetSpecies)
      ? post.authorPetSpecies
      : null,
    commentCount: post.commentCount,
    viewCount: post.viewCount,
    likeCount: post.likeCount,
    viewerLiked: post.authorId === viewerId ? post.viewerLiked : false,
    isFeynman: post.isFeynman,
    tags: post.tags ?? [],
  };
}
