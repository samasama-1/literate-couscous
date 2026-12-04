'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

export default function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (pathname === '/coming-soon' || pathname === '/design-review' || pathname.startsWith('/collection/') || pathname.startsWith('/balance/') || pathname === '/admin' || pathname.startsWith('/admin/orders/') || pathname === '/admin/batches' || pathname.startsWith('/admin/batches/')) ? null : children;
}
