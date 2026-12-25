export default function SellerLoading() {
  return (
    <div className="min-h-screen zb-dashboard-bg p-6 space-y-6 animate-pulse">
      <div className="h-10 w-64 bg-slate-200/80 rounded-xl" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-white/80 border border-slate-200/70" />
        ))}
      </div>
      <div className="h-96 rounded-2xl bg-white/80 border border-slate-200/70" />
    </div>
  );
}
