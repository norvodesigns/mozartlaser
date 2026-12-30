import type { Metadata } from 'next';
import { DeviceMark } from '@/components/DeviceMark';

export const metadata: Metadata = {
  title: 'This device counts again',
  robots: { index: false, follow: false },
};

// For Caleb's own phone and computers; nothing links here. The cookie comes
// with the page (next.config.mjs), so the page itself stays static.
export default function CountDevicePage() {
  return <DeviceMark wanted="in" />;
}
