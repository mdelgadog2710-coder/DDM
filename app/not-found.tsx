import Link from "next/link";

// Own "not found" page, so it keeps the site's colours (the default one switches to dark mode)
export default function NotFound() {
  return (
    <div className="py-12">
      <h1 className="mb-2 text-2xl font-semibold">Page not found</h1>
      <p className="mb-4 text-sm text-zinc-600">This address does not exist, or the record has been merged into another one.</p>
      <Link href="/contacts" className="underline">Go to contacts</Link>
    </div>
  );
}
