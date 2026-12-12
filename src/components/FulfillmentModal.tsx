import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Crosshair,
  ExternalLink,
  MapPin,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatRupee, formatTimeOfDay } from '../utils/format';
import {
  getSafeHref,
  getStoreOpenStatus,
  isDeliveryZoneSupported,
} from '../utils/pricing';
import type { FulfillmentType } from '../types';

interface FulfillmentModalProps {
  open: boolean;
  initialFocus?: 'area' | 'mode';
  onClose: () => void;
}

export function FulfillmentModal({
  open,
  initialFocus = 'mode',
  onClose,
}: FulfillmentModalProps) {
  const {
    lang,
    t,
    storeSettings,
    fulfillmentType,
    setFulfillmentType,
    selectedArea,
    setSelectedArea,
  } = useStore();

  const [draftMode, setDraftMode] = useState<FulfillmentType>(fulfillmentType);
  const [draftArea, setDraftArea] = useState<string>(selectedArea);
  const [customInput, setCustomInput] = useState('');
  const [zoneCheckedOutside, setZoneCheckedOutside] = useState(false);
  const [locLoading, setLocLoading] = useState(false);
  const [locNote, setLocNote] = useState('');
  const areaSelectRef = useRef<HTMLSelectElement | null>(null);

  useEffect(() => {
    if (open) {
      setDraftMode(initialFocus === 'area' ? 'Home Delivery' : fulfillmentType);
      setDraftArea(selectedArea || storeSettings.deliveryAreas[0] || '');
      setCustomInput('');
      setZoneCheckedOutside(false);
      setLocNote('');
      if (initialFocus === 'area') {
        window.setTimeout(() => {
          areaSelectRef.current?.focus();
        }, 60);
      }
    }
  }, [open, initialFocus, fulfillmentType, selectedArea, storeSettings.deliveryAreas]);

  if (!open) return null;

  const storeStatus = getStoreOpenStatus(storeSettings);
  const currentHour = new Date().getHours();
  const isBeforeCutoff =
    storeStatus.isOpen && currentHour < storeSettings.sameDayCutoffHour;
  const cutoffTimeText = formatTimeOfDay(storeSettings.sameDayCutoffHour, 0, lang);
  const safeMapsHref = getSafeHref(storeSettings.storeMapsUrl);

  const handleCheckCustomZone = () => {
    const clean = customInput.trim();
    if (!clean) return;
    if (isDeliveryZoneSupported(clean, storeSettings)) {
      setDraftArea(clean);
      setZoneCheckedOutside(false);
    } else {
      setZoneCheckedOutside(true);
    }
  };

  const handleUseMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocNote(t('locationUnavailable'));
      return;
    }
    setLocLoading(true);
    setLocNote('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocLoading(false);
        const lat = pos.coords.latitude.toFixed(4);
        const lng = pos.coords.longitude.toFixed(4);
        setLocNote(t('locationDetectedNote', { lat, lng }));
      },
      () => {
        setLocLoading(false);
        setLocNote(t('locationUnavailable'));
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  };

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
      <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col pb-safe">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <h2 id="fulfillment-modal-title" className="text-lg font-bold text-slate-900">
              {t('fulfillmentModalTitle')}
            </h2>
            <p
              className={`text-[12px] font-semibold mt-0.5 ${
                storeStatus.isOpen ? 'text-[#15803d]' : 'text-amber-700'
              }`}
            >
              {storeStatus.isOpen ? t('storeOpenBadge') : t('storeClosedBadge')} ·{' '}
              {storeStatus.getHoursLabel(lang)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="min-w-[44px] min-h-[44px] rounded-lg text-slate-600 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <p className="text-[12px] font-bold uppercase tracking-wide text-slate-600">
            {t('changeFulfillment')}
          </p>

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
                  <p className="text-[13px] text-slate-600 mt-0.5">
                    {t('homeDeliveryDesc')}
                  </p>
                </div>
              </div>
              {draftMode === 'Home Delivery' && (
                <CheckCircle2 className="w-5 h-5 text-[#0078ad] shrink-0" />
              )}
            </div>

            {draftMode === 'Home Delivery' && (
              <div
                className="mt-4 pt-3 border-t border-slate-200/80 space-y-3"
                onClick={(e) => e.stopPropagation()}
              >
                <div>
                  <label
                    htmlFor="modal-delivery-area"
                    className="block text-[13px] font-bold text-slate-800 mb-1.5"
                  >
                    {t('changeArea')} · {t('selectAreaLabel')}
                  </label>
                  <select
                    ref={areaSelectRef}
                    id="modal-delivery-area"
                    value={
                      storeSettings.deliveryAreas.includes(draftArea)
                        ? draftArea
                        : '__CUSTOM__'
                    }
                    onChange={(e) => {
                      if (e.target.value !== '__CUSTOM__') {
                        setDraftArea(e.target.value);
                        setZoneCheckedOutside(false);
                      }
                    }}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                  >
                    {storeSettings.deliveryAreas.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                    {!storeSettings.deliveryAreas.includes(draftArea) && draftArea && (
                      <option value="__CUSTOM__">{draftArea}</option>
                    )}
                  </select>
                </div>

                {/* Area / 6-digit PIN Checker */}
                <div>
                  <label
                    htmlFor="modal-area-pin"
                    className="block text-[13px] font-semibold text-slate-700 mb-1"
                  >
                    {t('orEnterAreaPinLabel')}
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="modal-area-pin"
                      type="text"
                      value={customInput}
                      onChange={(e) => {
                        setCustomInput(e.target.value);
                        if (zoneCheckedOutside) setZoneCheckedOutside(false);
                      }}
                      placeholder={t('areaPinPlaceholder')}
                      className="flex-1 min-w-0 h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                    />
                    <button
                      type="button"
                      onClick={handleCheckCustomZone}
                      disabled={!customInput.trim()}
                      className="px-4 min-h-[44px] rounded-lg bg-[#0c5273] hover:bg-[#0078ad] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {t('checkZoneBtn')}
                    </button>
                  </div>
                </div>

                {zoneCheckedOutside && (
                  <div className="rounded-xl bg-amber-50 border border-amber-300 p-3 space-y-2 text-[13px]">
                    <div className="flex items-start gap-2 font-bold text-amber-900">
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <span>{t('outsideDeliveryZoneTitle')}</span>
                    </div>
                    <p className="text-amber-900/90 pl-6">{t('outsideDeliveryZoneDesc')}</p>
                    <div className="pl-6">
                      <button
                        type="button"
                        onClick={() => {
                          setDraftMode('Store Pickup');
                          setZoneCheckedOutside(false);
                        }}
                        className="px-3.5 min-h-[40px] rounded-lg bg-[#15803d] hover:bg-emerald-800 text-white font-bold text-[13px] cursor-pointer"
                      >
                        {t('switchToPickup')}
                      </button>
                    </div>
                  </div>
                )}

                {/* Opt-in Location Button (never called on mount) */}
                <div>
                  <button
                    type="button"
                    disabled={locLoading}
                    onClick={handleUseMyLocation}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[13px] font-semibold text-[#0078ad] cursor-pointer"
                  >
                    <Crosshair className="w-4 h-4" />
                    <span>{locLoading ? t('locationDetecting') : t('useMyLocationBtn')}</span>
                  </button>
                  {locNote && (
                    <p className="text-[12px] text-slate-600 mt-1.5">{locNote}</p>
                  )}
                </div>

                <div className="text-[13px] text-slate-600 space-y-1">
                  <div className="flex items-center gap-1.5 text-[#15803d] font-semibold">
                    <Clock className="w-4 h-4 shrink-0" />
                    <span>
                      {isBeforeCutoff
                        ? t('promiseSameDayBefore', { time: cutoffTimeText })
                        : t('promiseSameDayAfter')}
                    </span>
                  </div>
                  <p className="text-slate-600">
                    {t('freeDeliveryAbove', { amount: storeSettings.freeDeliveryMin })} (
                    {t('feeLabel')} {formatRupee(storeSettings.deliveryFee, lang)})
                  </p>
                  {storeSettings.minOrderValue > 0 && (
                    <p className="text-slate-600">
                      {t('minOrderDeliveryNote', { amount: storeSettings.minOrderValue })}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Store Pickup Option */}
          <div
            onClick={() => {
              setDraftMode('Store Pickup');
              setZoneCheckedOutside(false);
            }}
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
                    <span className="text-[13px] font-bold text-[#15803d]">
                      {t('feeLabel')} {formatRupee(0, lang)}
                    </span>
                  </div>
                  <p className="text-[13px] text-slate-600 mt-0.5">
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
                <div className="flex items-start gap-2 text-[13px] text-slate-700">
                  <MapPin className="w-4 h-4 text-[#0078ad] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-slate-900">{t('storeAddressLabel')}</p>
                    <p className="text-slate-600 mt-0.5">{storeSettings.storeAddress}</p>
                  </div>
                </div>
                {safeMapsHref && (
                  <a
                    href={safeMapsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-[#0078ad] hover:underline"
                  >
                    <ExternalLink className="w-4 h-4" />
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
            className="w-full sm:w-auto px-6 min-h-[44px] rounded-xl bg-[#0078ad] hover:bg-[#0c5273] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {t('confirmSelection')}
          </button>
        </div>
      </div>
    </div>
  );
}
