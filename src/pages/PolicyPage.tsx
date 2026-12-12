import { ArrowLeft, Info } from 'lucide-react';
import { getPolicyContent } from '../constants/policies';
import { useStore } from '../context/StoreContext';
import type { PolicyType } from '../types';

interface PolicyPageProps {
  policyType: PolicyType;
  onBack: () => void;
}

export function PolicyPage({ policyType, onBack }: PolicyPageProps) {
  const { lang, t, storeSettings } = useStore();
  const content = getPolicyContent(policyType, lang, storeSettings);

  return (
    <div className="max-w-3xl mx-auto px-3 py-3 space-y-4 md:px-6 md:py-7">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 text-sm font-semibold text-slate-700 hover:text-[#0078ad] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t('back')}</span>
      </button>

      <div className="bg-white border border-slate-200 rounded-xl md:rounded-2xl p-4 md:p-7 space-y-5">
        <h1 className="text-xl md:text-2xl font-bold text-slate-900">
          {content.title}
        </h1>

        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5 text-[13px] font-medium text-amber-900">
          <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>{content.notice}</span>
        </div>

        <div className="space-y-4">
          {content.sections.map((section, idx) => (
            <section key={idx} className="space-y-1.5">
              <h2 className="text-base font-bold text-slate-900">
                {section.heading}
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {section.body}
              </p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
