import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page">
      <header className="page-head"><h1>Ez az oldal nem található</h1></header>
      <p className="empty">Lehet, hogy a tantárgyat vagy témakört már törölték. <Link href="/">Vissza a tantárgyakhoz</Link></p>
    </main>
  );
}
