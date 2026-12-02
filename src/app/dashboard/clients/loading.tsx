export default function ClientsLoading() {
  return (
    <main className="min-h-screen bg-[#F6F1E7] px-4 py-8 sm:px-7">
      <div className="mx-auto max-w-7xl animate-pulse">
        <div className="h-16 rounded-2xl bg-white" />
        <div className="mt-8 h-20 max-w-lg rounded-2xl bg-white/70" />
        <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-28 rounded-2xl bg-white" />
          ))}
        </div>
        <div className="mt-6 h-96 rounded-2xl bg-white" />
      </div>
    </main>
  );
}
