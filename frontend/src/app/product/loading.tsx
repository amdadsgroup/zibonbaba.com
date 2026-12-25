export default function ProductCatalogLoading() {
  return (
    <div className="max-w-[1440px] mx-auto py-8 px-4 lg:px-8 space-y-6 animate-pulse">
      <div className="h-8 w-64 bg-slate-200/80 rounded-xl" />
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="glass-primary rounded-2xl overflow-hidden">
            <div className="aspect-[4/3] bg-slate-200/70" />
            <div className="p-4 space-y-2">
              <div className="h-3 w-20 bg-slate-200 rounded" />
              <div className="h-4 w-3/4 bg-slate-200 rounded" />
              <div className="h-5 w-16 bg-slate-200 rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
