'use client';

import { useState } from 'react';

/** A piece's own video among its photographs: one still of it, and nothing of the video is fetched until it is asked for. */
export function Film({ src, still, name }: { src: string; still?: string; name: string }) {
  const [on, setOn] = useState(false);
  if (on || !still) return <video src={src} controls playsInline autoPlay={on} preload={on ? 'auto' : 'none'} aria-label={name} />;
  return (
    <button type="button" className="film" aria-label={`Play the video. ${name}`} onClick={() => setOn(true)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- already made in its one size */}
      <img src={still} alt="" loading="lazy" decoding="async" width={540} height={960} />
      <span className="film__play" aria-hidden="true" />
    </button>
  );
}
