import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Librería Guindalera · CRM",
  description: "CRM for a fictional neighbourhood bookshop. All data is invented.",
};

const MENU = [
  { href: "/contacts", texto: "Contacts" },
  { href: "/identity", texto: "Identity and review" },
  { href: "/segments", texto: "Segments" },
  { href: "/quality", texto: "Data quality" },
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-stone-50 text-zinc-900">
        <header className="border-b border-stone-200 bg-white">
          <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
            <Link href="/" className="font-serif text-lg font-semibold">
              Librería Guindalera <span className="font-sans text-sm font-normal text-zinc-500">· CRM</span>
            </Link>
            {MENU.map((m) => (
              <Link key={m.href} href={m.href} className="text-sm text-zinc-700 hover:text-zinc-950 hover:underline">
                {m.texto}
              </Link>
            ))}
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
        <footer className="border-t border-stone-200 py-3 text-center text-xs text-zinc-500">
          Invented business and data: no person is real · Code:{" "}
          <a className="underline" href="https://github.com/mdelgadog2710-coder/DDM">GitHub</a>
        </footer>
      </body>
    </html>
  );
}
