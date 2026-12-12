import {
  ChevronRight,
  ClipboardList,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import mangalMartLogo from '../assets/mangalmart-logo.jpeg';
import { APP_BUILD_INFO } from '../config/appConfig';
import { getDiagnosticsCopy } from '../constants/diagnosticsCopy';
import { useStore } from '../context/StoreContext';
import {
  buildTelHref,
  buildWhatsAppHref,
  getSafeHref,
  getStoreOpenStatus,
} from '../utils/pricing';
import type { PolicyType } from '../types';

interface MorePageProps {
  onOpenProfile: () => void;
  onOpenOrders: () => void;
  onOpenPolicy: (policy: PolicyType) => void;
}

export function MorePage({
  onOpenProfile,
  onOpenOrders,
  onOpenPolicy,
}: MorePageProps) {
  const { lang, setLanguage, t, user, storeSettings } = useStore();
  const diagCopy = getDiagnosticsCopy(lang);

  const storeStatus = getStoreOpenStatus(storeSettings);
  const safeMapsHref = getSafeHref(storeSettings.storeMapsUrl);
  const telHref = buildTelHref(storeSettings.storePhone);
  const waHref = buildWhatsAppHref(storeSettings.storeWhatsApp);

  const hasRegistrations = Boolean(
    storeSettings.fssaiNumber?.trim() ||
      storeSettings.gstNumber?.trim() ||
      storeSettings.businessRegNo?.trim()
  );

  const policyLinks: { id: PolicyType; label: string }[] = [
    { id: 'about', label: t('policyAbout') },
    { id: 'privacy', label: t('policyPrivacy') },
    { id: 'terms', label: t('policyTerms') },
    { id: 'refund', label: t('policyRefund') },
  ];

  return (
    <div className="max-w-4xl mx-auto px-3 py-3 space-y-4 md:px-6 md:py-7 md:space-y-6">
      <h1 className="text-lg md:text-2xl font-bold text-slate-900">
        {t('morePageTitle')}
      </h1>

      {/* Quick Account & Orders Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onOpenProfile}
          className="bg-white border border-slate-200 hover:border-[#0078ad]/60 rounded-xl p-4 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-sky-50 text-[#0078ad] flex items-center justify-center shrink-0">
              <UserIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-sm text-slate-900 truncate">
                {user ? t('profileTitle') : t('signIn')}
              </p>
              <p className="text-[13px] text-slate-600 truncate">
                {user ? user.email : t('authSubtitleProfile')}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
        </button>

        <button
          type="button"
          onClick={onOpenOrders}
          className="bg-white border border-slate-200 hover:border-[#0078ad]/60 rounded-xl p-4 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-[#15803d] flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-sm text-slate-900">{t('navOrders')}</p>
              <p className="text-[13px] text-slate-600">{t('viewDetails')}</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
        </button>
      </div>

      {/* Store Information Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 md:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <img
              src={mangalMartLogo}
              alt={t('brandName')}
              className="w-10 h-10 rounded-xl object-cover shrink-0 ring-1 ring-slate-200"
            />
            <h2 className="text-base font-bold text-slate-900">
              {storeSettings.storeName}
            </h2>
          </div>
          <span
            className={`text-[13px] font-bold px-2.5 py-0.5 rounded-full border ${
              storeStatus.isOpen
                ? 'bg-emerald-50 text-[#15803d] border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {storeStatus.isOpen ? t('storeOpenBadge') : t('storeClosedBadge')}
          </span>
        </div>

        <div className="space-y-2.5 text-sm text-slate-700">
          <div className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-[#0078ad] shrink-0 mt-0.5" />
            <div>
              <p>{storeSettings.storeAddress}</p>
              {safeMapsHref && (
                <a
                  href={safeMapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 min-h-[36px] text-[13px] font-semibold text-[#0078ad] hover:underline mt-0.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{t('viewOnMaps')}</span>
                </a>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-[#15803d] shrink-0" />
            <span>
              {t('openingHoursTitle')}: {storeStatus.getHoursLabel(lang)}
            </span>
          </div>
        </div>

        {(telHref || waHref) && (
          <div className="flex flex-wrap gap-2.5 pt-1">
            {telHref && (
              <a
                href={telHref}
                className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-sm font-semibold text-slate-900"
              >
                <Phone className="w-4 h-4 text-[#0078ad]" />
                <span>
                  {t('callStore')} ({storeSettings.storePhone})
                </span>
              </a>
            )}
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-[#15803d] hover:bg-emerald-800 text-sm font-semibold text-white"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{t('whatsappStore')}</span>
              </a>
            )}
          </div>
        )}

        {hasRegistrations && (
          <div className="pt-3 border-t border-slate-100 space-y-1 text-[13px] text-slate-600">
            <p className="font-bold text-slate-800 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#0078ad]" />
              <span>{t('registrationsTitle')}</span>
            </p>
            {storeSettings.fssaiNumber?.trim() && (
              <p>FSSAI: {storeSettings.fssaiNumber.trim()}</p>
            )}
            {storeSettings.gstNumber?.trim() && (
              <p>GSTIN: {storeSettings.gstNumber.trim()}</p>
            )}
            {storeSettings.businessRegNo?.trim() && (
              <p>Reg No: {storeSettings.businessRegNo.trim()}</p>
            )}
          </div>
        )}
      </section>

      {/* Language Toggle */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 md:p-5 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Globe className="w-5 h-5 text-[#0078ad]" />
          <span className="text-base font-bold text-slate-900">{t('languagePref')}</span>
        </div>
        <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-lg min-h-[44px]">
          <button
            type="button"
            onClick={() => setLanguage('bn')}
            className={`px-4 min-h-[36px] rounded-md text-sm font-bold transition-colors cursor-pointer ${
              lang === 'bn'
                ? 'bg-white text-[#0078ad] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            বাংলা
          </button>
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={`px-4 min-h-[36px] rounded-md text-sm font-bold transition-colors cursor-pointer ${
              lang === 'en'
                ? 'bg-white text-[#0078ad] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            English
          </button>
        </div>
      </section>

      {/* Policies List */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#0078ad]" />
          <h2 className="text-sm font-bold text-slate-900">
            {t('policiesSectionTitle')}
          </h2>
        </div>

        {policyLinks.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onOpenPolicy(item.id)}
            className="w-full min-h-[50px] px-4 flex items-center justify-between gap-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer text-left"
          >
            <span>{item.label}</span>
            <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
          </button>
        ))}
      </section>

      <p className="text-center text-[12px] font-mono text-slate-500 pt-1">
        {diagCopy.buildLabel}: {APP_BUILD_INFO.version} · {APP_BUILD_INFO.timestamp}
      </p>
    </div>
  );
}
