import Link from "next/link";

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F6F1E7] px-4 py-12 text-[#1F2A24]">
      <section className="w-full max-w-2xl rounded-[2rem] border border-[#1E4D3B]/10 bg-white p-7 shadow-xl shadow-[#1E4D3B]/5 sm:p-10">
        <Link href="/" className="text-xl font-bold tracking-tight text-[#1E4D3B]">
          nutria
        </Link>
        <p className="mt-8 text-xs font-bold uppercase tracking-[0.18em] text-[#9A6A47]">
          {eyebrow}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#1E4D3B] sm:text-4xl">
          {title}
        </h1>
        <p className="mt-3 leading-7 text-[#1F2A24]/65">{description}</p>
        <div className="mt-8">{children}</div>
      </section>
    </main>
  );
}
