"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { useEffect, useState, useTransition } from "react";

import { FeedPostCard } from "@/components/channels/feed-post";
import { PostCategoryChips } from "@/components/channels/post-category-chips";
import { EmptyState } from "@/components/layout/empty-state";
import { FocusAvatar } from "@/components/ui/focus-avatar";
import { Input } from "@/components/ui/input";
import { InsetGroup } from "@/components/ui/inset-group";
import type { PostCategory } from "@/config/categories";
import type { FeedPost } from "@/features/channels/get-channels";
import {
  searchPostsByTag,
  searchUsersAction,
} from "@/features/search/actions";
import type { UserSearchHit } from "@/features/search/repository";

const DEBOUNCE_MS = 300;

export function GlobalSearch({ viewerId }: { viewerId: string }) {
  const [query, setQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<PostCategory | null>(null);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [users, setUsers] = useState<UserSearchHit[]>([]);
  const [activeQuery, setActiveQuery] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const trimmed = query.trim();
  const hasQuery = trimmed.length > 0;
  const hasFilter = hasQuery || selectedTag !== null;

  useEffect(() => {
    if (!hasFilter) {
      return;
    }

    const timer = window.setTimeout(() => {
      startTransition(async () => {
        const postResult = await searchPostsByTag(
          hasQuery ? trimmed : (selectedTag ?? ""),
        );
        const userResult = hasQuery
          ? await searchUsersAction(trimmed)
          : { ok: true as const, users: [] };

        let nextPosts = postResult.ok ? postResult.posts : [];

        if (selectedTag && hasQuery) {
          nextPosts = nextPosts.filter((post) =>
            post.tags.includes(selectedTag),
          );
        }

        setPosts(nextPosts);
        setUsers(userResult.ok ? userResult.users : []);
        setActiveQuery(`${selectedTag ?? ""}:${trimmed}`);
      });
    }, DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [hasFilter, hasQuery, selectedTag, trimmed]);

  function submitSearch() {
    if (!hasFilter) {
      return;
    }

    startTransition(async () => {
      const postResult = await searchPostsByTag(
        hasQuery ? trimmed : (selectedTag ?? ""),
      );
      const userResult = hasQuery
        ? await searchUsersAction(trimmed)
        : { ok: true as const, users: [] };

      let nextPosts = postResult.ok ? postResult.posts : [];

      if (selectedTag && hasQuery) {
        nextPosts = nextPosts.filter((post) =>
          post.tags.includes(selectedTag),
        );
      }

      setPosts(nextPosts);
      setUsers(userResult.ok ? userResult.users : []);
      setActiveQuery(`${selectedTag ?? ""}:${trimmed}`);
    });
  }

  const resultsKey = `${selectedTag ?? ""}:${trimmed}`;
  const resultsReady = hasFilter && activeQuery === resultsKey;
  const showPosts = resultsReady && posts.length > 0;
  const showUsers = resultsReady && users.length > 0;
  const showEmpty =
    resultsReady && !pending && posts.length === 0 && users.length === 0;

  return (
    <div className="flex flex-col gap-6">
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          submitSearch();
        }}
      >
        <div className="relative">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => {
              const next = event.target.value;
              setQuery(next);
              if (next.trim().length === 0 && selectedTag === null) {
                setPosts([]);
                setUsers([]);
                setActiveQuery(null);
              }
            }}
            placeholder="Search posts or people"
            aria-label="Search posts or people"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="h-11 rounded-2xl border-0 bg-background pr-3 pl-10 text-base shadow-none focus-visible:ring-0"
          />
        </div>
        <PostCategoryChips
          selected={selectedTag ? [selectedTag] : []}
          showAll
          className="flex-nowrap overflow-x-auto px-0.5 py-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onClear={() => {
            setSelectedTag(null);
            if (!hasQuery) {
              setPosts([]);
              setUsers([]);
              setActiveQuery(null);
            }
          }}
          onToggle={(category) => {
            const next = selectedTag === category ? null : category;
            setSelectedTag(next);
            if (next === null && !hasQuery) {
              setPosts([]);
              setUsers([]);
              setActiveQuery(null);
            }
          }}
        />
      </form>

      {pending && hasFilter && !resultsReady ? (
        <EmptyState>Searching…</EmptyState>
      ) : null}

      {showEmpty ? <EmptyState>Nothing found</EmptyState> : null}

      {showPosts ? (
        <ul>
          {posts.map((post) => (
            <li key={post.id}>
              <FeedPostCard post={post} viewerId={viewerId} />
            </li>
          ))}
        </ul>
      ) : null}

      {showUsers ? (
        <InsetGroup>
          <ul>
            {users.map((user, index) => (
              <li key={user.username} className="relative">
                {index > 0 ? (
                  <div
                    aria-hidden
                    className="absolute top-0 right-4 left-14 h-px bg-border"
                  />
                ) : null}
                <div className="flex items-center gap-3 px-4 py-3.5">
                  <FocusAvatar
                    avatarUrl={user.avatarUrl}
                    petSpecies={user.pet?.species}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">@{user.username}</p>
                    {user.pet ? (
                      <p className="truncate text-xs text-muted-foreground">
                        {user.pet.name}
                      </p>
                    ) : null}
                  </div>
                  <Link
                    href={`/u/${user.username}`}
                    className="shrink-0 text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    View
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </InsetGroup>
      ) : null}
    </div>
  );
}
