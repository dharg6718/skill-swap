import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { AuthProvider } from './context/AuthContext';
import AppRoutes from './routes/AppRoutes';
import { Capacitor } from '@capacitor/core';

function App() {
  const appMode = Capacitor.isNativePlatform() ? 'native-app' : 'web-app';

  return (
    <div className={appMode}>
      <AuthProvider>
        <AppRoutes />
        <ToastContainer position="top-right" autoClose={3000} />
      </AuthProvider>
    </div>
  );
}

export default App;
