"use client";

import { useEffect, useState } from "react";

type Oferta = {
  title: string;
  supermarket: string;
  price: string | number;
  normal_price: string | number | null;
  url: string;
};

export default function Home() {
  const [ofertas, setOfertas] = useState<Oferta[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");

  const stats = [
    { label: "Ofertas cargadas", value: ofertas.length ? String(ofertas.length) : "0" },
    { label: "Supermercados", value: "4" },
    { label: "Seguimiento", value: "Activo" },
  ];

  useEffect(() => {
    async function cargarOfertas() {
      try {
        const res = await fetch("http://localhost:4000/offers");

        if (!res.ok) {
          throw new Error("No se pudieron cargar las ofertas");
        }

        const data: Oferta[] = await res.json();
        setOfertas(data);
      } catch (err: unknown) {
        if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("Ocurrió un error cargando datos");
        }
      } finally {
        setLoading(false);
      }
    }

    cargarOfertas();
  }, []);

  function formatearPrecio(valor: string | number | null | undefined): string {
    if (valor === null || valor === undefined || valor === "") return "Sin precio";
    return `$${Number(valor).toLocaleString("es-CL")}`;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-50 border-b bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900 font-bold text-white shadow-sm">
              CI
            </div>
            <div>
              <p className="leading-none font-semibold">CarritoInteligente.cl</p>
              <p className="text-xs text-slate-500">
                Ofertas reales para ahorrar en tus compras
              </p>
            </div>
          </div>

          <nav className="hidden items-center gap-6 text-sm text-slate-600 md:flex">
            <a href="#ofertas" className="hover:text-slate-900">
              Ofertas
            </a>
            <a href="#como-funciona" className="hover:text-slate-900">
              Cómo funciona
            </a>
            <a href="#supermercados" className="hover:text-slate-900">
              Supermercados
            </a>
          </nav>

          <a
            href="#ofertas"
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:opacity-90"
          >
            Ver ofertas
          </a>
        </div>
      </header>

      <section className="relative overflow-hidden bg-white">
        <div className="absolute inset-0 bg-gradient-to-br from-slate-100 via-white to-slate-200" />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-sm">
                Compara precios y encuentra ofertas reales
              </span>

              <h1 className="mt-5 text-4xl leading-tight font-bold tracking-tight text-slate-900 sm:text-5xl">
                Ahorra en el supermercado
                <span className="block text-slate-500">
                  con ofertas reales conectadas a tu backend
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-lg text-slate-600">
                CarritoInteligente reúne precios de supermercados chilenos en una sola
                vista clara, rápida y lista para crecer.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <a
                  href="#ofertas"
                  className="rounded-2xl bg-slate-900 px-6 py-3 text-center font-medium text-white shadow-lg shadow-slate-200 transition hover:opacity-90"
                >
                  Explorar ofertas
                </a>
                <a
                  href="#supermercados"
                  className="rounded-2xl border border-slate-300 bg-white px-6 py-3 text-center font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Ver supermercados
                </a>
              </div>

              <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
                {stats.map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <p className="text-2xl font-bold">{stat.value}</p>
                    <p className="mt-1 text-sm text-slate-500">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:pl-10">
              <div className="rounded-[28px] border border-slate-200 bg-white p-4 shadow-2xl shadow-slate-200 sm:p-5">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-sm text-slate-600">
                    {loading && "Cargando ofertas reales..."}
                    {!loading && error && `Error: ${error}`}
                    {!loading && !error && `Ofertas cargadas: ${ofertas.length}`}
                  </p>
                </div>

                <div className="mt-4 space-y-3">
                  {!loading &&
                    !error &&
                    ofertas.slice(0, 3).map((item: Oferta, index: number) => (
                      <div
                        key={`${item.title}-${item.supermarket}-${index}`}
                        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="text-xs font-medium uppercase tracking-wide text-emerald-600">
                              Oferta real
                            </p>
                            <h3 className="mt-1 font-semibold text-slate-900">
                              {item.title}
                            </h3>
                            <p className="mt-1 text-sm text-slate-500">
                              {item.supermarket}
                            </p>
                          </div>

                          <span className="rounded-xl bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                            Disponible
                          </span>
                        </div>

                        <div className="mt-4 flex items-end justify-between">
                          <div>
                            <p className="text-2xl font-bold">
                              {formatearPrecio(item.price)}
                            </p>
                          </div>

                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:opacity-90"
                          >
                            Ver oferta
                          </a>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        id="ofertas"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-medium text-slate-500">
              Datos conectados
            </p>
            <h2 className="text-3xl font-bold tracking-tight">
              Ofertas del día
            </h2>
          </div>
          <p className="max-w-2xl text-slate-600">
            Estas tarjetas ya salen desde tu backend en Node y PostgreSQL.
          </p>
        </div>

        {loading && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-600 shadow-sm">
            Cargando ofertas...
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700 shadow-sm">
            {error}
          </div>
        )}

        {!loading && !error && (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
            {ofertas.map((item: Oferta, index: number) => (
              <div
                key={`${item.title}-${item.supermarket}-${index}`}
                className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                    {item.supermarket}
                  </span>
                  <span className="text-xs font-semibold text-emerald-600">
                    Oferta
                  </span>
                </div>

                <div className="mt-5">
                  <h3 className="min-h-[56px] text-lg leading-snug font-semibold">
                    {item.title}
                  </h3>
                  <div className="mt-4">
                    <p className="text-3xl font-bold tracking-tight">
                      {formatearPrecio(item.price)}
                    </p>
                  </div>
                </div>

                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 block w-full rounded-2xl bg-slate-900 px-4 py-3 text-center text-sm font-medium text-white transition hover:opacity-90"
                >
                  Ver oferta
                </a>
              </div>
            ))}
          </div>
        )}
      </section>

      <section id="como-funciona" className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mb-10 max-w-2xl">
            <p className="text-sm font-medium text-slate-500">Proceso simple</p>
            <h2 className="mt-1 text-3xl font-bold tracking-tight">
              Cómo funciona
            </h2>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                paso: "01",
                titulo: "Tu scraper carga datos",
                texto:
                  "El backend obtiene precios y los guarda para servirlos al frontend.",
              },
              {
                paso: "02",
                titulo: "El frontend consume la API",
                texto:
                  "La página lee /offers y muestra las ofertas reales automáticamente.",
              },
              {
                paso: "03",
                titulo: "El usuario hace clic",
                texto:
                  "Cada clic pasa por tu ruta de tracking y luego redirige a la tienda.",
              },
            ].map((item) => (
              <div
                key={item.paso}
                className="rounded-[24px] border border-slate-200 bg-slate-50 p-6"
              >
                <span className="text-sm font-semibold text-slate-400">
                  {item.paso}
                </span>
                <h3 className="mt-3 text-xl font-semibold">{item.titulo}</h3>
                <p className="mt-3 leading-relaxed text-slate-600">
                  {item.texto}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="supermercados"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="rounded-[32px] bg-slate-900 p-8 text-white shadow-xl md:p-10">
          <div className="grid items-center gap-8 md:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-slate-300">
                Base lista para crecer
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight">
                Ya tienes frontend + backend conectados
              </h2>
              <p className="mt-4 max-w-xl text-slate-300">
                El siguiente paso será filtrar, mejorar diseño, subir a Vercel y
                conectar el dominio.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {["Lider", "Jumbo", "Tottus", "Santa Isabel"].map((name) => (
                <div
                  key={name}
                  className="rounded-2xl border border-white/10 bg-white/5 px-4 py-5 text-center font-medium"
                >
                  {name}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-slate-500 sm:px-6 lg:flex-row lg:px-8">
          <p>© 2026 CarritoInteligente.cl</p>
          <p>Encuentra ofertas, compara y ahorra mejor.</p>
        </div>
      </footer>
    </div>
  );
}