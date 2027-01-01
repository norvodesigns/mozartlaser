import { LivePiece, liveMetadata } from '@/components/three-d/LivePiece';

const SLUG = 'lamp-post-bookmark';

export const generateMetadata = () => liveMetadata(SLUG);

export default function Page() {
  return <LivePiece slug={SLUG} />;
}
