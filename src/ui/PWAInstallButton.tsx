import { useState, type FC } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from './usePWAInstall';

export const PWAInstallButton: FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="px-3.5 py-2 bg-[#c51d35]/90 hover:bg-[#dc2640] border border-[#e11d48] text-white text-xs font-semibold rounded-md flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Install Android App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="px-3.5 py-2 bg-[#0d1420]/90 hover:bg-[#152033] border border-[#223047] text-[#cbd5e1] text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Install on iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-sm rounded-lg bg-[#0b1019] border border-[#243247] p-5 shadow-2xl">
              <h3 className="font-display text-xl font-bold text-[#f1f5f9]">
                Install on iPhone / iPad
              </h3>
              <p className="mt-2 text-xs text-[#94a3b8] leading-relaxed">
                1. Tap the <strong className="text-[#e2e8f0]">Share</strong> button in Safari.
                <br />
                2. Scroll down and tap{' '}
                <strong className="text-[#e2e8f0]">Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full py-2 rounded bg-[#152033] hover:bg-[#1e2d47] border border-[#2b3c57] text-xs font-semibold text-[#f1f5f9] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
