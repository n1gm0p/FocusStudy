"use client";

import { Image as ImageIcon, X } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { PostCategoryChips } from "@/components/channels/post-category-chips";
import { Button } from "@/components/ui/button";
import { FocusAvatar } from "@/components/ui/focus-avatar";
import {
  MAX_POST_CATEGORIES,
  type PostCategory,
} from "@/config/categories";
import { createPost } from "@/features/channels/actions";
import {
  MAX_POST_CONTENT_LENGTH,
  MAX_POST_IMAGE_LENGTH,
  MAX_POST_IMAGES,
} from "@/features/channels/schema";
import type { PetSpecies } from "@/generated/prisma/enums";
import { compressImageToFeedDataUrl } from "@/lib/compress-image";

function autosize(element: HTMLTextAreaElement): void {
  element.style.height = "auto";
  element.style.height = `${element.scrollHeight}px`;
}

export function PostComposer({
  channelId,
  avatarUrl,
  petSpecies,
  onInvalidate,
}: {
  channelId: string;
  avatarUrl?: string | null;
  petSpecies: PetSpecies | null;
  onInvalidate?: () => void;
}) {
  const router = useRouter();
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [content, setContent] = useState("");
  const [tags, setTags] = useState<PostCategory[]>([]);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [isFeynman, setIsFeynman] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [compressing, setCompressing] = useState(false);

  const canPost =
    (content.trim().length > 0 || imageUrls.length > 0) &&
    !pending &&
    !compressing;

  function clearImages() {
    setImageUrls([]);
    if (fileRef.current) {
      fileRef.current.value = "";
    }
  }

  function removeImage(index: number) {
    setImageUrls((current) => current.filter((_, i) => i !== index));
    if (fileRef.current) {
      fileRef.current.value = "";
    }
  }

  async function onPickImages(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) {
      return;
    }

    setError(null);

    const incoming = Array.from(fileList);
    const room = MAX_POST_IMAGES - imageUrls.length;

    if (room <= 0) {
      toast.error(`You can add up to ${MAX_POST_IMAGES} photos`);
      if (fileRef.current) {
        fileRef.current.value = "";
      }
      return;
    }

    if (incoming.length > room) {
      toast.error(`You can add up to ${MAX_POST_IMAGES} photos`);
    }

    const selected = incoming.slice(0, room);
    setCompressing(true);

    try {
      const next: string[] = [];

      for (const file of selected) {
        const dataUrl = await compressImageToFeedDataUrl(file);

        if (dataUrl.length > MAX_POST_IMAGE_LENGTH) {
          setError("Image is too large");
          continue;
        }

        next.push(dataUrl);
      }

      if (next.length > 0) {
        setImageUrls((current) => [...current, ...next].slice(0, MAX_POST_IMAGES));
      }
    } catch {
      setError("Could not read image");
    } finally {
      setCompressing(false);
      if (fileRef.current) {
        fileRef.current.value = "";
      }
    }
  }

  function submit() {
    if (!canPost) {
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await createPost({
        channelId,
        content,
        title: undefined,
        isFeynman,
        imageUrls,
        tags,
      });

      if (!result.ok) {
        setError(result.error ?? "Could not post");
        return;
      }

      setContent("");
      setTags([]);
      setIsFeynman(false);
      clearImages();
      if (areaRef.current) {
        areaRef.current.style.height = "auto";
      }
      router.refresh();
      onInvalidate?.();
    });
  }

  function toggleCategory(category: PostCategory) {
    setTags((current) => {
      if (current.includes(category)) {
        return current.filter((value) => value !== category);
      }

      if (current.length >= MAX_POST_CATEGORIES) {
        return current;
      }

      return [...current, category];
    });
  }

  return (
    <form
      className="flex gap-3 border-b border-border pb-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <FocusAvatar
        avatarUrl={avatarUrl}
        petSpecies={petSpecies}
        size="sm"
      />

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <textarea
          ref={areaRef}
          value={content}
          maxLength={MAX_POST_CONTENT_LENGTH}
          rows={2}
          placeholder="What's on your mind?"
          aria-label="What's on your mind?"
          onChange={(event) => {
            setContent(event.target.value);
            autosize(event.target);
          }}
          className="max-h-48 min-h-[4.5rem] resize-none bg-transparent pt-2 text-sm leading-relaxed outline-none placeholder:text-muted-foreground"
        />
        <p className="text-xs text-muted-foreground">
          Supports basic Markdown: bold, italic, - lists
        </p>
        <PostCategoryChips
          selected={tags}
          max={MAX_POST_CATEGORIES}
          onToggle={toggleCategory}
        />
        {imageUrls.length > 0 ? (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {imageUrls.map((url, index) => (
              <li
                key={`${index}-${url.slice(0, 32)}`}
                className="relative aspect-square overflow-hidden rounded-xl border border-border bg-muted"
              >
                {/* Data URLs skip next/image; img is the supported MVP path. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt=""
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeImage(index)}
                  aria-label="Remove photo"
                  className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-foreground/70 text-background transition-colors hover:bg-foreground"
                >
                  <X className="size-3" strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <div className="flex items-center justify-between gap-3">
          <label className="flex min-w-0 cursor-pointer items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={isFeynman}
              onChange={(event) => setIsFeynman(event.target.checked)}
              className="size-3.5 accent-foreground"
            />
            <span className="truncate">Post as Feynman Explanation</span>
          </label>
          <div className="flex shrink-0 items-center gap-1">
            <input
              ref={fileRef}
              type="file"
              multiple
              accept="image/*"
              className="hidden"
              aria-hidden
              tabIndex={-1}
              onChange={(event) => {
                void onPickImages(event.target.files);
              }}
            />
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              disabled={
                pending || compressing || imageUrls.length >= MAX_POST_IMAGES
              }
              aria-label="Add photos"
              onClick={() => fileRef.current?.click()}
              className="text-muted-foreground"
            >
              <ImageIcon className="size-4" strokeWidth={1.75} />
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={!canPost}
              className="rounded-full px-4"
            >
              {pending ? "Posting…" : "Post"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
