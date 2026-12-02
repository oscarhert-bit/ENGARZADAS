import { useState } from 'react';

interface BrandDividerProps {
  className?: string;
}

export function BrandDivider({ className = '' }: BrandDividerProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={`flex items-center justify-center w-full py-2 ${className}`}
      aria-hidden="true"
    >
      {!imgFailed ? (
        <img
          src="/assets/brand/separador_dorado.png"
          alt=""
          onError={() => setImgFailed(true)}
          className="h-5 sm:h-6 w-auto max-w-[320px] sm:max-w-[440px] object-contain select-none"
          referrerPolicy="no-referrer"
        />
      ) : (
        <div className="flex items-center justify-center gap-3 w-full max-w-md px-6">
          <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[#C4A36B]" />
          <span className="text-[#C4A36B] text-xs">✦</span>
          <span className="w-2.5 h-2.5 rounded-full bg-[#C6A8D8] border border-[#C4A36B]" />
          <span className="text-[#C4A36B] text-xs">✦</span>
          <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[#C4A36B]" />
        </div>
      )}
    </div>
  );
}
