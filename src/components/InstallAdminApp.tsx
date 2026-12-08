import { Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  canPromptInstall,
  isAdminLink,
  isInstalledApp,
  isIos,
  onInstallChange,
  promptInstall,
} from '../lib/installApp';

/** Tarjeta para instalar el panel de administración como app en el celular. */
export function InstallAdminApp() {
  const [, bump] = useState(0);
  const [showSteps, setShowSteps] = useState(false);

  useEffect(() => onInstallChange(() => bump((n) => n + 1)), []);

  if (isInstalledApp()) return null;

  const adminLink = isAdminLink();
  const ios = isIos();

  const onInstall = async () => {
    if (!adminLink) {
      // Se reabre con el enlace de administradora para que el celular instale la app correcta.
      window.location.assign('/?modo=admin');
      return;
    }
    if (canPromptInstall()) {
      await promptInstall();
      return;
    }
    setShowSteps(true);
  };

  return (
    <div className="mx-4 mt-3 rounded-2xl border border-[#E8DDF0] bg-[#F2EAF3]/60 p-3 flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <Smartphone className="w-5 h-5 text-[#593C68] shrink-0" strokeWidth={1.5} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[#593C68]">Ten el panel como app en tu celular</p>
          <p className="text-[11px] text-[#79538C]">
            Se abre con un toque desde tu pantalla de inicio, como cualquier app.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onInstall()}
          className="shrink-0 min-h-[36px] px-3.5 rounded-full bg-[#593C68] text-white text-xs font-semibold"
        >
          Instalar
        </button>
      </div>
      {showSteps && (
        <p className="text-xs text-[#593C68] leading-relaxed">
          {ios
            ? 'En iPhone: abre este enlace en Safari, toca el botón Compartir (el cuadrado con la flecha hacia arriba) y elige «Añadir a pantalla de inicio».'
            : 'En Android: toca los tres puntitos de Chrome (arriba a la derecha) y elige «Instalar aplicación» o «Añadir a la pantalla de inicio».'}
        </p>
      )}
    </div>
  );
}
