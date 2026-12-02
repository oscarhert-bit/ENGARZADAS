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
        <h1 className="font-accent text-3xl sm:text-[42px] text-[#593C68] leading-tight text-balance mb-1.5">
          Pequeños detalles, grandes significados.
        </h1>

        <p className="text-xs sm:text-sm text-[#593C68]/90 max-w-xl mx-auto leading-relaxed mb-2.5">
          Elige tus piezas favoritas y cierra tu pedido directo por WhatsApp 💜
        </p>

        <BrandDivider />
      </div>
    </section>
  );
}
