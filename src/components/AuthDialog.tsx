import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Cloud, Lock, Mail, CheckCircle2, AlertCircle, UploadCloud, DownloadCloud, LogOut, Key } from "lucide-react";
import { supabase, isSupabaseConfigured, syncLocalMemoriesToCloud, fetchMemoriesFromCloud } from "../lib/supabase";
import { useStore } from "../store";

export default function AuthDialog() {
  const open = useStore((s) => s.authModal);
  const memories = useStore((s) => s.memories);
  const trips = useStore((s) => s.trips);
  const user = useStore((s) => s.user);

  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => {
      useStore.setState({ user: data.user ?? null });
    });
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      useStore.setState({ user: session?.user ?? null });
    });
    return () => authListener.subscription.unsubscribe();
  }, []);

  if (!open) return null;

  const close = () => {
    useStore.setState({ authModal: false });
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        setSuccessMsg("Account created! Check your email to confirm registration, or sign in directly if auto-confirm is enabled.");
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        useStore.setState({ user: data.user });
        setSuccessMsg("Signed in successfully!");
        setTimeout(() => close(), 1200);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSyncLocalToCloud = async () => {
    setSyncing(true);
    setErrorMsg(null);
    try {
      await syncLocalMemoriesToCloud(memories, trips);
      setSuccessMsg(`Successfully uploaded ${memories.length} memories & photos to your cloud account!`);
      useStore.getState().showToast("Cloud sync complete ☁️");
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to sync memories to cloud");
    } finally {
      setSyncing(false);
    }
  };

  const handleFetchFromCloud = async () => {
    setSyncing(true);
    setErrorMsg(null);
    try {
      const data = await fetchMemoriesFromCloud();
      if (data && data.memories.length) {
        useStore.setState({ memories: data.memories, trips: data.trips });
        setSuccessMsg(`Downloaded ${data.memories.length} memories from your cloud account!`);
        useStore.getState().showToast("Restored from cloud ☁️");
      } else {
        setErrorMsg("No cloud memories found in this account yet.");
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to download cloud memories");
    } finally {
      setSyncing(false);
    }
  };

  const handleSignOut = async () => {
    if (supabase) await supabase.auth.signOut();
    useStore.setState({ user: null });
    setSuccessMsg("Signed out.");
    setTimeout(() => close(), 800);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
        onClick={close}
      >
        <motion.div
          initial={{ scale: 0.95, y: 16 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.95, y: 16 }}
          onClick={(e) => e.stopPropagation()}
          className="glass rounded-3xl w-full max-w-md p-6 sm:p-8 border border-white/15 shadow-[0_20px_60px_rgba(0,0,0,0.8)] relative"
        >
          <button
            onClick={close}
            className="absolute top-5 right-5 w-8 h-8 rounded-full hover:bg-white/10 text-white/60 hover:text-white grid place-items-center transition-colors"
          >
            <X size={16} />
          </button>

          {/* Header */}
          <div className="flex items-center gap-3 mb-6">
            <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#ffd08a] to-[#ffb25b] grid place-items-center text-[#1a1000] shadow-[0_0_20px_rgba(255,178,91,0.3)]">
              <Cloud size={20} />
            </span>
            <div>
              <h2 className="font-display italic text-2xl text-white">Wayfarer Cloud</h2>
              <p className="text-xs text-white/50">Sync between phone, laptop, and share online</p>
            </div>
          </div>

          {/* State 1: Supabase Keys not configured */}
          {!isSupabaseConfigured ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs leading-relaxed flex items-start gap-2.5">
                <Key size={16} className="text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-amber-300">Supabase Connection Ready</div>
                  Your app code is fully configured for cloud sync. To connect your database, simply add your credentials to your environment variables (`.env` or Vercel settings):
                </div>
              </div>

              <div className="bg-black/60 p-3.5 rounded-xl border border-white/10 font-mono text-[11px] text-white/70 space-y-1">
                <div>VITE_SUPABASE_URL=https://your-project.supabase.co</div>
                <div>VITE_SUPABASE_ANON_KEY=your-anon-key-here</div>
              </div>

              <p className="text-xs text-white/45 leading-relaxed">
                Once set, your journal will automatically sync to Postgres 24/7, accessible from any device even with your laptop off.
              </p>

              <button
                type="button"
                onClick={close}
                className="w-full h-11 rounded-full font-semibold text-sm text-[#1a1000] bg-gradient-to-br from-[#ffd08a] to-[#ffb25b] hover:brightness-105 transition-all shadow-[0_0_20px_rgba(255,178,91,0.3)]"
              >
                Got it
              </button>
            </div>
          ) : user ? (
            /* State 2: Logged In */
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between">
                <div>
                  <div className="text-[10px] tracking-widest uppercase text-white/40">Signed in as</div>
                  <div className="text-sm font-medium text-white truncate max-w-[220px]">{user.email}</div>
                </div>
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              </div>

              {successMsg && (
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-xs flex items-center gap-2">
                  <CheckCircle2 size={14} className="shrink-0 text-emerald-400" />
                  <span>{successMsg}</span>
                </div>
              )}
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs flex items-center gap-2">
                  <AlertCircle size={14} className="shrink-0 text-rose-400" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={syncing}
                  onClick={handleSyncLocalToCloud}
                  className="w-full h-11 rounded-2xl bg-gradient-to-br from-[#ffd08a] to-[#ffb25b] text-[#1a1000] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.98] transition-all disabled:opacity-50"
                >
                  <UploadCloud size={16} />
                  {syncing ? "Uploading memories..." : "Upload local memories to cloud"}
                </button>
                <button
                  type="button"
                  disabled={syncing}
                  onClick={handleFetchFromCloud}
                  className="w-full h-11 rounded-2xl glass hover:bg-white/10 text-white font-medium text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                >
                  <DownloadCloud size={16} />
                  Download cloud memories to device
                </button>
              </div>

              <div className="pt-3 border-t border-white/10 flex justify-between items-center text-xs">
                <span className="text-white/40">{memories.length} memories tracked</span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="text-rose-300 hover:text-rose-200 flex items-center gap-1.5 transition-colors"
                >
                  <LogOut size={13} /> Sign out
                </button>
              </div>
            </div>
          ) : (
            /* State 3: Log In / Sign Up Form */
            <form onSubmit={handleAuth} className="space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs flex items-center gap-2">
                  <AlertCircle size={14} className="shrink-0 text-rose-400" />
                  <span>{errorMsg}</span>
                </div>
              )}
              {successMsg && (
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-xs flex items-center gap-2">
                  <CheckCircle2 size={14} className="shrink-0 text-emerald-400" />
                  <span>{successMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-[10px] tracking-widest uppercase text-white/40 mb-1.5">Email address</label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/35" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full bg-white/6 border border-white/10 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-[#ffb25b]/70 focus:bg-white/8 transition-colors text-white placeholder:text-white/30"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] tracking-widest uppercase text-white/40 mb-1.5">Password</label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/35" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full bg-white/6 border border-white/10 rounded-xl pl-10 pr-3.5 py-2.5 text-sm outline-none focus:border-[#ffb25b]/70 focus:bg-white/8 transition-colors text-white placeholder:text-white/30"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-11 rounded-full font-semibold text-sm text-[#1a1000] bg-gradient-to-br from-[#ffd08a] to-[#ffb25b] hover:brightness-105 active:scale-[0.98] transition-all shadow-[0_0_20px_rgba(255,178,91,0.3)] disabled:opacity-50 mt-2"
              >
                {loading ? "Processing..." : isSignUp ? "Create account" : "Sign in"}
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsSignUp(!isSignUp);
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className="text-xs text-white/60 hover:text-white transition-colors"
                >
                  {isSignUp ? "Already have an account? Sign in" : "Need an account? Create one"}
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
