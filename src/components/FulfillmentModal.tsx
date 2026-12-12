import { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { FulfillmentType } from '../types';

interface FulfillmentModalProps {
  open: boolean;
  onClose: () => void;
}

export function FulfillmentModal({ open, onClose }: FulfillmentModalProps) {
  const {
    t,
    storeSettings,
    fulfillmentType,
    setFulfillmentType,
    selectedArea,
    setSelectedArea,
  } = useStore();

  const [draftMode, setDraftMode] = useState<FulfillmentType>(fulfillmentType);
  const [draftArea, setDraftArea] = useState<string>(selectedArea);

  useEffect(() => {
    if (open) {
      setDraftMode(fulfillmentType);
      setDraftArea(selectedArea || storeSettings.deliveryAreas[0] || '');
    }
  }, [open, fulfillmentType, selectedArea, storeSettings.deliveryAreas]);

  if (!open) return null;

  const currentHour = new Date().getHours();
  const isBeforeCutoff = currentHour < storeSettings.sameDayCutoffHour;
  const displayHour12 =
    storeSettings.sameDayCutoffHour > 12
      ? storeSettings.sameDayCutoffHour - 12
      : storeSettings.sameDayCutoffHour;

  const handleConfirm = () => {
    setFulfillmentType(draftMode);
    if (draftMode === 'Home Delivery' && draftArea) {
      setSelectedArea(draftArea);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fulfillment-modal-title"
    >
      <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="fulfillment-modal-title" className="text-lg font-bold text-slate-900">
            {t('fulfillmentModalTitle')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Home Delivery Option */}
          <div
            onClick={() => setDraftMode('Home Delivery')}
            className={`rounded-xl border p-4 transition-colors cursor-pointer ${
              draftMode === 'Home Delivery'
                ? 'border-[#0078ad] bg-sky-50/40 ring-1 ring-[#0078ad]'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#0078ad]/10 text-[#0078ad] flex items-center justify-center shrink-0">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">
                    {t('homeDeliveryTitle')}
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {t('homeDeliveryDesc')}
                  </p>
                </div>
              </div>
              {draftMode === 'Home Delivery' && (
                <CheckCircle2 className="w-5 h-5 text-[#0078ad] shrink-0" />
              )}
            </div>

            {draftMode === 'Home Delivery' && (
              <div className="mt-4 pt-3 border-t border-slate-200/80 space-y-3">
                <div>
                  <label
                    htmlFor="modal-delivery-area"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    {t('selectAreaLabel')}
                  </label>
                  <select
                    id="modal-delivery-area"
                    value={draftArea}
                    onChange={(e) => setDraftArea(e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                  >
                    {storeSettings.deliveryAreas.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="text-xs text-slate-600 space-y-1">
                  <div className="flex items-center gap-1.5 text-[#15803d] font-medium">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isBeforeCutoff
                        ? t('promiseSameDayBefore', { hour: displayHour12 })
                        : t('promiseSameDayAfter')}
                    </span>
                  </div>
                  <p className="text-slate-500">
                    {t('freeDeliveryAbove', { amount: storeSettings.freeDeliveryMinOrder })} (₹
                    {storeSettings.deliveryCharge})
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Store Pickup Option */}
          <div
            onClick={() => setDraftMode('Store Pickup')}
            className={`rounded-xl border p-4 transition-colors cursor-pointer ${
              draftMode === 'Store Pickup'
                ? 'border-[#0078ad] bg-sky-50/40 ring-1 ring-[#0078ad]'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#15803d]/10 text-[#15803d] flex items-center justify-center shrink-0">
                  <Store className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-slate-900 text-base">
                      {t('storePickupTitle')}
                    </h3>
                    <span className="text-xs font-bold text-[#15803d]">
                      ₹0 {t('free')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {t('storePickupDesc')}
                  </p>
                </div>
              </div>
              {draftMode === 'Store Pickup' && (
                <CheckCircle2 className="w-5 h-5 text-[#0078ad] shrink-0" />
              )}
            </div>

            {draftMode === 'Store Pickup' && (
              <div className="mt-4 pt-3 border-t border-slate-200/80 space-y-2.5">
                <div className="flex items-start gap-2 text-xs text-slate-700">
                  <MapPin className="w-4 h-4 text-[#0078ad] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-slate-900">{t('storeAddressLabel')}</p>
                    <p className="text-slate-600 mt-0.5">{storeSettings.storeAddress}</p>
                  </div>
                </div>
                {storeSettings.storeMapsUrl && (
                  <a
                    href={storeSettings.storeMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0078ad] hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{t('viewOnMaps')}</span>
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={handleConfirm}
            className="w-full sm:w-auto px-6 h-10 rounded-lg bg-[#0078ad] hover:bg-[#0c5273] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {t('confirmSelection')}
          </button>
        </div>
      </div>
    </div>
  );
}
