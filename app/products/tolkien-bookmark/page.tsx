import { LivePiece, liveMetadata } from '@/components/three-d/LivePiece';

const SLUG = 'tolkien-bookmark';

export const generateMetadata = () => liveMetadata(SLUG);

export default function Page() {
  return <LivePiece slug={SLUG} />;
}
