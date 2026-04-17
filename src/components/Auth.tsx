import { useState } from 'react';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { LogIn, ShieldCheck, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';

export default function Auth() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    if (loading) return;
    
    setLoading(true);
    setError(null);
    
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    
    try {
      await signInWithPopup(auth, provider);
    } catch (err: any) {
      // Ignore cancellation errors
      if (err.code === 'auth/cancelled-popup-request' || err.code === 'auth/popup-closed-by-user') {
        console.log('SignIn cancelled by user');
      } else {
        console.error('Login failed:', err);
        setError(err.message || 'Authentication failed');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center h-screen bg-slate-50 p-6">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="w-full max-w-md bg-white rounded-3xl shadow-xl p-8 flex flex-col items-center text-center"
      >
        <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mb-6">
          <ShieldCheck className="w-8 h-8 text-blue-600" />
        </div>
        <h1 className="text-3xl font-bold text-slate-900 mb-2 font-sans tracking-tight">SmartCheck</h1>
        <p className="text-slate-500 mb-8 font-sans">AI-Powered Smart Attendance System</p>
        
        <button
          onClick={handleLogin}
          disabled={loading}
          className="w-full bg-slate-900 text-white rounded-2xl py-4 px-6 font-medium flex items-center justify-center gap-3 hover:bg-slate-800 transition-colors group disabled:opacity-70 disabled:cursor-not-allowed"
        >
          {loading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <LogIn className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          )}
          {loading ? 'Connecting...' : 'Sign in with Google'}
        </button>

        {error && (
          <p className="mt-4 text-sm text-red-500 bg-red-50 p-3 rounded-xl w-full">
            {error}
          </p>
        )}
        
        <p className="mt-8 text-xs text-slate-400 font-mono uppercase tracking-widest">
          Secure • Fast • Accurate
        </p>
      </motion.div>
    </div>
  );
}
