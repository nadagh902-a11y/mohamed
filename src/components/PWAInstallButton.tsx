import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Monitor,
  QrCode,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const {
    isInstallable,
    isInstalled,
    platform,
    desktopOS,
    isInIframe,
    install,
  } = usePWAInstall();

  const [showGuide, setShowGuide] = useState(false);
  const [guideTab, setGuideTab] = useState<'pc' | 'mobile'>('mobile');
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [customPublicUrl, setCustomPublicUrl] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem('tesbih_public_url') || '';
    } catch {
      return '';
    }
  });

  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const isPrivatePreview =
    typeof window !== 'undefined' &&
    (isInIframe ||
      /ais-(dev|pre)-.*\.run\.app$/i.test(window.location.hostname) ||
      window.location.hostname === 'localhost');

  const normalizedCustomUrl = customPublicUrl.trim().replace(/\/+$/, '');
  const shareUrl = isPrivatePreview ? normalizedCustomUrl : currentOrigin;

  useEffect(() => {
    setGuideTab(platform === 'desktop' ? 'pc' : 'mobile');
  }, [platform]);

  useEffect(() => {
    if (!showGuide || !shareUrl) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(shareUrl, {
      width: 176,
      margin: 1,
      color: {
        dark: '#132A23',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [showGuide, shareUrl]);

  if (isInstalled) {
    return null;
  }

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl || window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in some embedded contexts
    }
  };

  const osHint =
    desktopOS === 'windows'
      ? 'Windows (Chrome / Edge)'
      : desktopOS === 'mac'
        ? 'Mac (Chrome / Safari)'
        : 'PC (Chrome / Edge)';

  return (
    <>
      <div className="rounded-2xl border border-[#132A23]/10 bg-white p-4 dark:border-[#EBF0ED]/10 dark:bg-[#131C19]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-[#132A23] dark:text-[#EBF0ED]">
              Installer sur PC et téléphone
            </h3>
            <p className="mt-0.5 text-xs text-[#132A23]/60 dark:text-[#EBF0ED]/60">
              Application autonome avec Adhan et horaires hors ligne
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isInstallable && (
              <button
                type="button"
                onClick={install}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1B5E48] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#154A39] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E48] dark:bg-[#34A87E] dark:text-[#0C1210] dark:hover:bg-[#2C936E] whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Installer</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(true)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E48] whitespace-nowrap shrink-0 ${
                isInstallable
                  ? 'border border-[#132A23]/15 bg-[#F7F8F6] text-[#132A23] hover:bg-[#132A23]/5 dark:border-[#EBF0ED]/15 dark:bg-[#0C1210] dark:text-[#EBF0ED]'
                  : 'bg-[#1B5E48] text-white hover:bg-[#154A39] dark:bg-[#34A87E] dark:text-[#0C1210] dark:hover:bg-[#2C936E]'
              }`}
            >
              {isInstallable ? (
                <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isInstallable ? 'PC / Mobile' : 'Setup d’installation'}</span>
            </button>
          </div>
        </div>
      </div>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#132A23]/10 bg-white p-5 shadow-xl sm:p-6 dark:border-[#EBF0ED]/10 dark:bg-[#131C19]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3
                  id="pwa-guide-title"
                  className="font-display text-2xl font-semibold text-[#132A23] dark:text-[#EBF0ED]"
                >
                  Setup d’installation Tesbih
                </h3>
                <p className="mt-1 text-xs text-[#132A23]/60 dark:text-[#EBF0ED]/60">
                  Installez l’application sur votre ordinateur ou votre téléphone
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fermer"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#132A23]/60 hover:bg-[#132A23]/5 dark:text-[#EBF0ED]/60 dark:hover:bg-[#EBF0ED]/10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Platform Tabs */}
            <div
              role="tablist"
              aria-label="Choix de l’appareil"
              className="mt-4 grid grid-cols-2 gap-1 rounded-2xl bg-[#F7F8F6] p-1 dark:bg-[#0C1210]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={guideTab === 'pc'}
                onClick={() => setGuideTab('pc')}
                className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  guideTab === 'pc'
                    ? 'bg-white text-[#1B5E48] shadow-xs dark:bg-[#1A2622] dark:text-[#34A87E]'
                    : 'text-[#132A23]/65 hover:text-[#132A23] dark:text-[#EBF0ED]/65'
                }`}
              >
                <Monitor className="h-4 w-4" aria-hidden="true" />
                <span>PC (Windows / Mac)</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={guideTab === 'mobile'}
                onClick={() => setGuideTab('mobile')}
                className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  guideTab === 'mobile'
                    ? 'bg-white text-[#1B5E48] shadow-xs dark:bg-[#1A2622] dark:text-[#34A87E]'
                    : 'text-[#132A23]/65 hover:text-[#132A23] dark:text-[#EBF0ED]/65'
                }`}
              >
                <Smartphone className="h-4 w-4" aria-hidden="true" />
                <span>Téléphone</span>
              </button>
            </div>

            {/* Private preview notice + Public URL input for QR code */}
            {isPrivatePreview && (
              <div className="mt-4 space-y-2.5 rounded-2xl border border-[#B5893A]/35 bg-[#B5893A]/10 p-3.5 text-xs text-[#7D5A1C] dark:border-[#D4AF6A]/35 dark:bg-[#D4AF6A]/10 dark:text-[#D4AF6A]">
                <p className="leading-relaxed">
                  Aperçu privé AI Studio : pour installer sur téléphone <strong>sans GitHub ni Netlify</strong>, cliquez sur le bouton <strong>Déployer (Deploy app)</strong> en haut d’AI Studio puis collez le lien obtenu ci-dessous pour afficher le QR code (ou utilisez GitHub Pages).
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const ghUrl = 'https://nadagh902-a11y.github.io/mohamed';
                      setCustomPublicUrl(ghUrl);
                      try {
                        window.localStorage.setItem('tesbih_public_url', ghUrl);
                      } catch {}
                    }}
                    className="inline-flex min-h-[34px] items-center rounded-lg bg-[#1B5E48] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#154A39] dark:bg-[#34A87E] dark:text-[#0C1210]"
                  >
                    Utiliser GitHub Pages
                  </button>
                  <span className="text-[11px] opacity-80">
                    ou collez votre lien Deploy / Cloud Run
                  </span>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="url"
                    value={customPublicUrl}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomPublicUrl(val);
                      try {
                        window.localStorage.setItem('tesbih_public_url', val);
                      } catch {}
                    }}
                    placeholder="https://...run.app ou lien public"
                    className="min-h-[38px] flex-1 rounded-xl border border-[#B5893A]/30 bg-white px-3 py-1.5 text-xs text-[#132A23] placeholder:text-[#132A23]/40 focus:border-[#1B5E48] focus:outline-none dark:border-[#D4AF6A]/30 dark:bg-[#0C1210] dark:text-[#EBF0ED]"
                  />
                  {normalizedCustomUrl && (
                    <a
                      href={normalizedCustomUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#132A23] px-3 py-1.5 text-xs font-medium text-white dark:bg-[#EBF0ED] dark:text-[#0C1210] whitespace-nowrap shrink-0"
                    >
                      <span>Ouvrir</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className="mt-4 space-y-4">
              {guideTab === 'pc' ? (
                <>
                  {isInstallable && platform === 'desktop' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await install();
                        if (ok) setShowGuide(false);
                      }}
                      className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B5E48] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#154A39] dark:bg-[#34A87E] dark:text-[#0C1210]"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>Installer maintenant sur {osHint}</span>
                    </button>
                  )}

                  <div className="rounded-2xl border border-[#132A23]/10 bg-[#F7F8F6] p-4 dark:border-[#EBF0ED]/10 dark:bg-[#0C1210]">
                    <div className="text-sm font-semibold text-[#132A23] dark:text-[#EBF0ED]">
                      Installation sur {osHint}
                    </div>
                    <ol className="mt-2.5 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[#132A23]/75 dark:text-[#EBF0ED]/75">
                      <li>
                        Ouvrez l’application dans <strong>Google Chrome</strong> ou <strong>Microsoft Edge</strong>.
                      </li>
                      <li>
                        Cliquez sur l’icône <strong>Installer Tesbih</strong> à droite de la barre d’adresse (ou menu <strong>⋮ → Caster, enregistrer et partager → Installer la page en tant qu’application</strong>).
                      </li>
                      <li>
                        Cliquez sur <strong>Installer</strong> : un raccourci apparaît sur votre <strong>Bureau</strong> et dans la <strong>barre des tâches</strong> (ou le Dock sur Mac).
                      </li>
                    </ol>
                  </div>

                  <div className="rounded-2xl border border-[#132A23]/10 bg-[#F7F8F6] p-4 dark:border-[#EBF0ED]/10 dark:bg-[#0C1210]">
                    <div className="text-sm font-semibold text-[#132A23] dark:text-[#EBF0ED]">
                      Installation autonome sur Windows (sans GitHub ni Netlify)
                    </div>
                    <ol className="mt-2.5 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[#132A23]/75 dark:text-[#EBF0ED]/75">
                      <li>
                        Téléchargez le dossier ZIP directement depuis AI Studio (icône <strong>Télécharger / Download app</strong> en haut à droite) et extrayez-le.
                      </li>
                      <li>
                        Ouvrez le dossier <strong>setup-pc</strong> et double-cliquez sur <strong>Installer-Tesbih-Windows.bat</strong>.
                      </li>
                      <li>
                        Un raccourci <strong>Tesbih</strong> est créé sur votre <strong>Bureau Windows</strong> et l’application se lance en fenêtre dédiée, même sans connexion Internet.
                      </li>
                    </ol>
                  </div>

                  {desktopOS === 'mac' && (
                    <div className="rounded-2xl border border-[#132A23]/10 bg-[#F7F8F6] p-4 dark:border-[#EBF0ED]/10 dark:bg-[#0C1210]">
                      <div className="text-xs font-semibold text-[#132A23] dark:text-[#EBF0ED]">
                        Sur Mac avec Safari
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#132A23]/70 dark:text-[#EBF0ED]/70">
                        Dans la barre de menu en haut, cliquez sur <strong>Fichier → Ajouter au Dock</strong>.
                      </p>
                    </div>
                  )}

                  {/* QR Code to quickly send to phone from PC */}
                  {qrDataUrl && (
                    <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#132A23]/10 bg-[#F7F8F6] p-4 sm:flex-row dark:border-[#EBF0ED]/10 dark:bg-[#0C1210]">
                      <img
                        src={qrDataUrl}
                        alt="QR Code pour ouvrir Tesbih sur téléphone"
                        className="h-28 w-28 rounded-xl border border-[#132A23]/10 bg-white p-1.5 shrink-0"
                      />
                      <div className="text-center sm:text-left">
                        <div className="text-xs font-semibold text-[#132A23] dark:text-[#EBF0ED]">
                          Installer aussi sur votre téléphone
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#132A23]/65 dark:text-[#EBF0ED]/65">
                          Scannez ce QR code avec l’appareil photo de votre téléphone pour ouvrir directement le lien sans le retaper.
                        </p>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  {isInstallable && platform === 'android' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await install();
                        if (ok) setShowGuide(false);
                      }}
                      className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B5E48] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#154A39] dark:bg-[#34A87E] dark:text-[#0C1210]"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>Installer sur ce téléphone Android</span>
                    </button>
                  )}

                  <div className="rounded-2xl border border-[#132A23]/10 bg-[#F7F8F6] p-4 dark:border-[#EBF0ED]/10 dark:bg-[#0C1210]">
                    <div className="text-sm font-semibold text-[#132A23] dark:text-[#EBF0ED]">
                      Sur Android (Google Chrome / Samsung Internet)
                    </div>
                    <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[#132A23]/75 dark:text-[#EBF0ED]/75">
                      <li>
                        Ouvrez le lien dans <strong>Chrome</strong> sur votre téléphone.
                      </li>
                      <li>
                        Touchez le menu <strong>⋮</strong> en haut à droite.
                      </li>
                      <li>
                        Sélectionnez <strong>Installer l’application</strong> (ou <strong>Ajouter à l’écran d’accueil</strong>).
                      </li>
                    </ol>
                  </div>

                  <div className="rounded-2xl border border-[#132A23]/10 bg-[#F7F8F6] p-4 dark:border-[#EBF0ED]/10 dark:bg-[#0C1210]">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#132A23] dark:text-[#EBF0ED]">
                      <Share
                        className="h-4 w-4 text-[#1B5E48] dark:text-[#34A87E]"
                        aria-hidden="true"
                      />
                      <span>Sur iPhone / iPad (Safari)</span>
                    </div>
                    <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[#132A23]/75 dark:text-[#EBF0ED]/75">
                      <li>
                        Ouvrez le lien directement dans <strong>Safari</strong>.
                      </li>
                      <li>
                        Touchez le bouton <strong>Partager</strong> (carré avec flèche vers le haut).
                      </li>
                      <li>
                        Touchez <strong>Sur l’écran d’accueil</strong> puis <strong>Ajouter</strong>.
                      </li>
                    </ol>
                  </div>

                  {qrDataUrl && platform === 'desktop' && (
                    <div className="flex items-center gap-3 rounded-2xl border border-[#132A23]/10 bg-[#F7F8F6] p-3.5 dark:border-[#EBF0ED]/10 dark:bg-[#0C1210]">
                      <img
                        src={qrDataUrl}
                        alt="QR Code pour ouvrir Tesbih sur téléphone"
                        className="h-24 w-24 rounded-xl border border-[#132A23]/10 bg-white p-1.5 shrink-0"
                      />
                      <p className="text-xs leading-relaxed text-[#132A23]/70 dark:text-[#EBF0ED]/70">
                        Scannez ce code avec votre téléphone pour ouvrir <strong>{shareUrl}</strong> directement.
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
              {shareUrl && (
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#132A23]/15 px-4 py-2 text-xs font-medium text-[#132A23] hover:bg-[#132A23]/5 dark:border-[#EBF0ED]/15 dark:text-[#EBF0ED] dark:hover:bg-[#EBF0ED]/10"
                >
                  {copied ? (
                    <>
                      <Check
                        className="h-3.5 w-3.5 text-[#1B5E48] dark:text-[#34A87E]"
                        aria-hidden="true"
                      />
                      <span>Lien copié</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copier le lien</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[42px] rounded-xl bg-[#1B5E48] px-5 py-2 text-xs font-medium text-white hover:bg-[#154A39] dark:bg-[#34A87E] dark:text-[#0C1210] dark:hover:bg-[#2C936E]"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
