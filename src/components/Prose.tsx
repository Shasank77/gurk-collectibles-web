export function Prose({ children }: { children: React.ReactNode }) {
  return (
    <div className="max-w-2xl space-y-4 leading-relaxed [&_h1]:text-3xl [&_h1]:font-bold [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:pt-4 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-brand [&_a]:underline [&_table]:w-full [&_td]:border-t [&_td]:border-border [&_td]:py-2 [&_th]:text-left [&_th]:py-2">
      {children}
    </div>
  );
}
