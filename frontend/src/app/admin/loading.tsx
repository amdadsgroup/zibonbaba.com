export default function AdminLoading() {
  return (
    <div className="min-h-screen zb-dashboard-bg p-6 space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-8 w-56 bg-slate-200/80 rounded-xl" />
        <div className="h-9 w-36 bg-slate-200/80 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-white/80 border border-slate-200/70" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 h-80 rounded-2xl bg-white/80 border border-slate-200/70" />
        <div className="h-80 rounded-2xl bg-white/80 border border-slate-200/70" />
      </div>
    </div>
  );
}
