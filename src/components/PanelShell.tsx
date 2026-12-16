import { motion } from "framer-motion";

export function PanelShell({ children, color = "#ffb25b" }: { children: React.ReactNode; color?: string }) {
  return (
    <motion.aside
      initial={{ opacity: 0, x: 70 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 70 }}
      transition={{ type: "spring", stiffness: 140, damping: 22 }}
      className="fixed z-30 right-0 top-0 h-full w-full sm:w-[440px] max-sm:top-auto max-sm:bottom-0 max-sm:h-[64vh]"
    >
      {/* frosted glass backdrop that prevents background text bleed-through */}
      <div className="absolute inset-0 bg-[#050816]/88 backdrop-blur-3xl border-l border-white/10 max-sm:border-l-0 max-sm:border-t" />
      <div
        className="absolute inset-0 opacity-35 pointer-events-none"
        style={{ background: `radial-gradient(500px 360px at 100% 0%, ${color}33, transparent 70%)` }}
      />
      <div className="relative h-full overflow-y-auto no-scrollbar px-6 sm:px-8 pt-8 pb-10 sm:pr-9">{children}</div>
    </motion.aside>
  );
}
