export default function DashboardLoading() {
  return (
    <div className="max-w-[1440px] mx-auto py-8 px-4 lg:px-8 space-y-6 animate-pulse">
      <div className="h-9 w-52 bg-slate-200/80 rounded-xl" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-white/80 border border-slate-200/70" />
        ))}
      </div>
      <div className="h-72 rounded-2xl bg-white/80 border border-slate-200/70" />
    </div>
  );
}
