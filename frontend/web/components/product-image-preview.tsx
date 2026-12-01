"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ImageOffIcon } from "lucide-react";
import {
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogPanel,
  DialogTitle,
  DialogTrigger,
} from "@selfx/ui";

export function ProductImagePreview({
  src,
  name,
  thumbnail = false,
}: {
  src: string;
  name: string;
  thumbnail?: boolean;
}) {
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => setUnavailable(false), [src]);
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            className={cn(
              "h-auto overflow-hidden rounded-lg border bg-muted/20 p-0",
              thumbnail
                ? "size-16 shrink-0 transition-shadow hover:border-primary/40 hover:shadow-sm"
                : "w-full",
            )}
            aria-label={`Preview ${name} image`}
          />
        }
      >
        {unavailable ? (
          <span className="flex items-center justify-center gap-2 p-3 text-sm text-muted-foreground">
            <ImageOffIcon aria-hidden="true" className="size-5 shrink-0" />
            {!thumbnail && "Image unavailable"}
          </span>
        ) : (
          <Image
            unoptimized
            src={src}
            alt=""
            width={thumbnail ? 64 : 600}
            height={thumbnail ? 64 : 700}
            className={
              thumbnail
                ? "size-full object-contain p-1"
                : "max-h-72 w-full object-contain"
            }
            onError={() => setUnavailable(true)}
          />
        )}
      </DialogTrigger>
      <DialogContent size="wide">
        <DialogHeader>
          <DialogTitle>{name} image</DialogTitle>
          <DialogDescription>Larger product preview.</DialogDescription>
        </DialogHeader>
        <DialogPanel>
          {unavailable ? (
            <p
              role="status"
              className="py-8 text-center text-sm text-muted-foreground"
            >
              This product image is unavailable.
            </p>
          ) : (
            <Image
              unoptimized
              src={src}
              alt={name}
              width={1200}
              height={1400}
              className="max-h-[65dvh] w-full object-contain"
              onError={() => setUnavailable(true)}
            />
          )}
        </DialogPanel>
      </DialogContent>
    </Dialog>
  );
}
