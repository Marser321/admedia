import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="text-center max-w-md">
        <div className="text-8xl font-bold text-slate-200 mb-4">404</div>
        <h1 className="text-2xl font-bold text-slate-900 mb-3">Página no encontrada</h1>
        <p className="text-slate-500 mb-8 leading-relaxed">
          La ruta que buscás no existe o fue movida. Verificá la URL e intentá de nuevo.
        </p>
        <Link 
          href="/"
          className="inline-flex items-center gap-2 bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold text-sm hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-200"
        >
          Volver al Inicio
        </Link>
      </div>
    </main>
  );
}
