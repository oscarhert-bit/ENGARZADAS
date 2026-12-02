import { BrandDivider } from './BrandDivider';

export function Hero() {
  return (
    <section
      id="top"
      className="relative overflow-hidden bg-gradient-to-b from-[#E8DDF0] via-[#EFE7F4] to-[#F2EAF3] border-b border-[#E8DDF0]"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.06] pointer-events-none bg-repeat"
        style={{
          backgroundImage: 'url(/assets/brand/patron_lavanda.jpg)',
          backgroundSize: '260px auto',
        }}
      />

      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-7 text-center">
        <h1 className="font-accent text-3xl sm:text-[42px] text-[#593C68] leading-tight text-balance mb-2">
          Pequeños detalles, grandes significados.
        </h1>

        <p className="text-sm sm:text-base text-[#593C68] max-w-2xl mx-auto leading-relaxed mb-2.5 font-medium">
          1. Toca las piezas que te gusten · 2. Se abrirá tu WhatsApp para
          terminar la compra directo con nuestra vendedora 💜
        </p>

        <BrandDivider />
      </div>
    </section>
  );
}
