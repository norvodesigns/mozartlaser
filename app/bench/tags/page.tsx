import type { Metadata } from 'next';
import { BenchTags } from './BenchTags';

export const metadata: Metadata = {
  title: 'Bench: tags',
  robots: { index: false, follow: false },
};

/* Caleb's page for writing tags at the bench (see lib/pieces.ts). It makes a
   new code, shows the link to write onto the tag, and keeps the last few on
   this phone. Making a code changes nothing anywhere else. */
export default function BenchTagsPage() {
  return (
    <section className="wrap status">
      <BenchTags />
    </section>
  );
}
