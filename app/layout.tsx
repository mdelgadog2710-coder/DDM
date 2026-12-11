import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Librería Guindalera · CRM",
  description: "CRM de una librería de barrio inventada. Todos los datos son ficticios.",
};

const MENU = [
  { href: "/contactos", texto: "Contactos" },
  { href: "/identidad", texto: "Identidad y revisión" },
  { href: "/segmentos", texto: "Segmentos" },
  { href: "/calidad", texto: "Calidad de datos" },
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-stone-50 text-zinc-900">
        <div className="bg-amber-200 px-4 py-1 text-center text-xs text-amber-950">
          Proyecto universitario · <strong>todos los datos son inventados</strong>: ninguna persona es real
        </div>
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
          Librería Guindalera es un negocio inventado · Código:{" "}
          <a className="underline" href="https://github.com/mdelgadog2710-coder/DDM">GitHub</a>
        </footer>
      </body>
    </html>
  );
}
