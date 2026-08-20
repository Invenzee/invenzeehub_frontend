"use client";

import { useEffect, useId, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type LinkDialogValues = {
  text: string;
  href: string;
};

export function AddLinkDialog({
  open,
  onOpenChange,
  initialText = "",
  initialHref = "",
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialText?: string;
  initialHref?: string;
  onSave: (values: LinkDialogValues) => void;
}) {
  const textId = useId();
  const linkId = useId();
  const [text, setText] = useState(initialText);
  const [href, setHref] = useState(initialHref);

  useEffect(() => {
    if (!open) return;
    setText(initialText);
    setHref(initialHref || "https://");
  }, [open, initialText, initialHref]);

  const canSave = Boolean(text.trim() && href.trim());

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSave) return;
    let link = href.trim();
    if (link && !/^https?:\/\//i.test(link) && !link.startsWith("#") && !link.startsWith("mailto:")) {
      link = `https://${link}`;
    }
    onSave({ text: text.trim(), href: link });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" showCloseButton>
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">Add link</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor={textId}>Text</Label>
            <Input
              id={textId}
              value={text}
              onChange={(e) => setText(e.target.value)}
              autoFocus
              placeholder="Display text"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={linkId}>Link</Label>
            <Input
              id={linkId}
              value={href}
              onChange={(e) => setHref(e.target.value)}
              placeholder="https://"
              inputMode="url"
            />
          </div>
          <DialogFooter className="border-0 bg-transparent p-0 sm:justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!canSave}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
