"use client";

import { useState } from "react";
import { Button } from "./button";
import { Field, inputClass } from "./form";

const maxSide = 640;

/** Shrinks the picture in the browser, because saved data has to stay small. */
async function toSmallDataUrl(file: File): Promise<string> {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

export function ImageField({ label, value, onChange }: { label: string; value: string | null; onChange: (value: string | null) => void }) {
  const [error, setError] = useState<string | null>(null);

  async function choose(file: File | undefined) {
    if (!file) return;
    try {
      onChange(await toSmallDataUrl(file));
      setError(null);
    } catch {
      setError("This file could not be read as an image.");
    }
  }

  return (
    <div className="space-y-2">
      <Field label={label} hint="PNG, JPEG or WebP. It is made smaller before it is saved.">
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => void choose(event.target.files?.[0])} className={inputClass} />
      </Field>
      {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
      {value && <div className="flex items-end gap-3"><Picture src={value} name={label} className="h-20 w-28" /><Button small variant="secondary" onClick={() => onChange(null)}>Remove image</Button></div>}
    </div>
  );
}

/** Shows the saved picture, or the first letter of the name when there is none. */
export function Picture({ src, name, className = "" }: { src: string | null; name: string; className?: string }) {
  if (src) return <div role="img" aria-label={name} className={`rounded-xl bg-cover bg-center ${className}`} style={{ backgroundImage: `url("${src}")` }} />;
  return <div aria-hidden="true" className={`grid place-items-center rounded-xl bg-brand-soft font-serif text-3xl font-bold text-brand ${className}`}>{name[0]}</div>;
}
