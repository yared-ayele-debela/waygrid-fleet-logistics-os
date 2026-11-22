import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { TopNav } from './TopNav';
import { MobileSidebar } from './MobileSidebar';
import { ToastContainer } from '@/components/shared/Toast';

export function AppLayout() {
  return (
    <div className="min-h-screen bg-canvas p-2 sm:p-4 lg:p-6 transition-colors">
      <div className="haulora-shell mx-auto flex min-h-[calc(100vh-1rem)] sm:min-h-[calc(100vh-2rem)] lg:min-h-[calc(100vh-3rem)] max-w-[1640px] flex-col overflow-hidden">
        <Header />
        <TopNav />
        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-7 lg:py-6">
          <Outlet />
        </main>
      </div>
      <MobileSidebar />
      <ToastContainer />
    </div>
  );
}
