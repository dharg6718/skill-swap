import { Outlet } from 'react-router-dom';
import Navbar from '../components/common/Navbar';
import Footer from '../components/common/Footer';
import { Capacitor } from '@capacitor/core';

const MainLayout = () => {
  const isNativeApp = Capacitor.isNativePlatform();

  return (
    <div className="android-app flex min-h-screen flex-col bg-transparent">
      <Navbar />
      <main className={`flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-5 lg:py-10 ${isNativeApp ? 'pb-24 lg:pb-10' : 'pb-5 lg:pb-10'}`}>
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};

export default MainLayout;
