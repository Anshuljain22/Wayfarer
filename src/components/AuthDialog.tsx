import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Cloud, CheckCircle2, AlertCircle, UploadCloud, DownloadCloud, Sparkles } from "lucide-react";
import { isSupabaseConfigured, syncLocalMemoriesToCloud, fetchMemoriesFromCloud } from "../lib/supabase";
import { useStore } from "../store";

export default function AuthDialog() {
  const open = useStore((s) => s.authModal);
  const memories = useStore((s) => s.memories);
  const trips = useStore((s) => s.trips);

  const [syncing, setSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!open) return null;

  const close = () => {
    useStore.setState({ authModal: false });
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSyncLocalToCloud = async () => {
    setSyncing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await syncLocalMemoriesToCloud(memories, trips);
      setSuccessMsg(`Uploaded ${memories.length} memories & photos to your Supabase cloud!`);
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
    setSuccessMsg(null);
    try {
      const data = await fetchMemoriesFromCloud();
      if (data && data.memories.length > 0) {
        useStore.setState({ memories: data.memories, trips: data.trips });
        setSuccessMsg(`Refreshed ${data.memories.length} memories from Supabase cloud!`);
        useStore.getState().showToast("Restored from cloud ☁️");
      } else {
        setErrorMsg("No cloud memories found in Supabase yet. Try clicking 'Sync to Cloud' first.");
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to fetch cloud memories");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 10 }}
          className="relative w-full max-w-md glass-panel p-6 sm:p-7 rounded-2xl shadow-2xl border border-white/15"
        >
          <button
            type="button"
            onClick={close}
            className="absolute top-4 right-4 text-white/50 hover:text-white transition-colors p-1 rounded-full hover:bg-white/10"
          >
            <X size={18} />
          </button>

          <div className="flex items-center gap-3 mb-4 text-[#ffb25b]">
            <Cloud size={24} />
            <h2 className="font-display italic text-2xl text-white">Wayfarer Cloud</h2>
          </div>

          <p className="text-xs sm:text-sm text-white/70 mb-5 leading-relaxed">
            Your travel journal is linked directly to your Supabase cloud database. All new memories and photos save automatically without any login required.
          </p>

          <div className="bg-white/5 border border-white/10 rounded-xl p-3.5 mb-5 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-white/60">Cloud Database</span>
              <span className="text-emerald-400 font-medium flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse" />
                {isSupabaseConfigured ? "Connected" : "Local Mode"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-white/60">Showcase Access</span>
              <span className="text-white/90 font-medium">Public Showcase (No login needed)</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-white/60">Memories on Device</span>
              <span className="text-white/90 font-semibold">{memories.length}</span>
            </div>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-red-200 text-xs flex items-start gap-2">
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-xs flex items-start gap-2">
              <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              disabled={syncing}
              onClick={handleSyncLocalToCloud}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#ffb25b] to-[#ff7e40] text-black font-semibold text-xs transition-all shadow-lg active:scale-95 disabled:opacity-50"
            >
              <UploadCloud size={16} />
              {syncing ? "Syncing..." : "Sync to Cloud"}
            </button>
            <button
              type="button"
              disabled={syncing}
              onClick={handleFetchFromCloud}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl glass hover:bg-white/15 text-white font-medium text-xs transition-all border border-white/15 active:scale-95 disabled:opacity-50"
            >
              <DownloadCloud size={16} />
              {syncing ? "Pulling..." : "Pull from Cloud"}
            </button>
          </div>

          <div className="mt-4 pt-3 border-t border-white/10 text-center">
            <span className="text-[11px] text-white/50 flex items-center justify-center gap-1.5">
              <Sparkles size={12} className="text-[#ffb25b]" />
              Changes you make save automatically to the cloud.
            </span>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
