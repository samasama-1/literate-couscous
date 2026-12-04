'use client';

import {usePathname} from 'next/navigation';
import type {ReactNode} from 'react';

// Keep the established admin, private payment/collection and coming-soon layouts independent.
export default function PublicVisualFrame({children}: {children: ReactNode}) {
  const pathname = usePathname();
  const publicPage = !pathname.startsWith('/admin') && !pathname.startsWith('/collection/') &&
    !pathname.startsWith('/balance/') && pathname !== '/coming-soon' && pathname !== '/design-review';
  return <div className={publicPage ? 'public-site' : 'site-frame'}>{children}</div>;
}
