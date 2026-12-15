'use client';

import { usePathname } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import Toast from '@/components/Toast';

/**
 * Wraps the application chrome so customer-facing navigation and footer
 * (including the shopping cart) are hidden across all `/admin` routes.
 */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith('/admin');

  return (
    <>
      {!isAdminRoute && <Navbar />}
      <main className={`flex-1 ${isAdminRoute ? '' : 'pt-20'}`}>
        {children}
      </main>
      {!isAdminRoute && <Footer />}
      <Toast />
    </>
  );
}
