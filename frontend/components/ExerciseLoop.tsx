import { exercisePhotos } from "@/lib/exerciseMedia";

// The start and end position, crossfading on a loop. Reduced motion shows the start only.
export default function ExerciseLoop({ name }: { name: string }) {
  const photos = exercisePhotos(name);
  if (!photos) return null;
  return (
    <span className="relative block size-16 shrink-0 overflow-hidden rounded-control bg-surface-muted">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photos[0]} alt={`${name}, start and end position`} className="size-full object-cover" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photos[1]} alt="" className="animate-frame-swap absolute inset-0 size-full object-cover" />
    </span>
  );
}
