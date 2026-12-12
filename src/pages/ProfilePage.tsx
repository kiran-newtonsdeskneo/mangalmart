import { useEffect, useState } from 'react';
import {
  Check,
  Edit3,
  Globe,
  LogOut,
  MapPin,
  Plus,
  ShieldAlert,
  Star,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { SavedAddress } from '../types';
import { ConfirmModal } from '../components/ConfirmModal';

interface ProfilePageProps {
  registerBackHandler?: (handler: (() => boolean) | null) => void;
  onModalHistoryPush?: (tag: string) => void;
}

export function ProfilePage({
  registerBackHandler,
  onModalHistoryPush,
}: ProfilePageProps) {
  const {
    lang,
    setLanguage,
    t,
    user,
    userProfile,
    storeSettings,
    saveProfileChanges,
    saveUserAddresses,
    logout,
    deleteMyAccount,
    showToast,
  } = useStore();

  const [name, setName] = useState(userProfile?.name || user?.displayName || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addrLabel, setAddrLabel] = useState('');
  const [addrArea, setAddrArea] = useState(storeSettings.deliveryAreas[0] || '');
  const [addrPin, setAddrPin] = useState('');
  const [addrLine, setAddrLine] = useState('');
  const [addrLandmark, setAddrLandmark] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrDefault, setAddrDefault] = useState(false);
  const [addrSaving, setAddrSaving] = useState(false);
  const [addrError, setAddrError] = useState('');

  const [deleteAddrId, setDeleteAddrId] = useState<string | null>(null);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [needsReauth, setNeedsReauth] = useState(false);
  const [reauthPassword, setReauthPassword] = useState('');
  const [deleteAccountError, setDeleteAccountError] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    if (userProfile) {
      setName(userProfile.name || user?.displayName || '');
      setPhone(userProfile.phone || '');
    }
  }, [userProfile, user?.displayName]);

  // Register Back handler for open modals on Profile page
  useEffect(() => {
    if (!registerBackHandler) return;
    const anyModalOpen =
      addressModalOpen ||
      deleteAddrId !== null ||
      logoutConfirmOpen ||
      deleteAccountOpen;

    if (anyModalOpen) {
      registerBackHandler(() => {
        if (deleteAccountOpen && !deletingAccount) {
          setDeleteAccountOpen(false);
          return true;
        }
        if (logoutConfirmOpen) {
          setLogoutConfirmOpen(false);
          return true;
        }
        if (deleteAddrId !== null) {
          setDeleteAddrId(null);
          return true;
        }
        if (addressModalOpen) {
          setAddressModalOpen(false);
          return true;
        }
        return false;
      });
    } else {
      registerBackHandler(null);
    }
    return () => registerBackHandler(null);
  }, [
    addressModalOpen,
    deleteAddrId,
    logoutConfirmOpen,
    deleteAccountOpen,
    deletingAccount,
    registerBackHandler,
  ]);

  const savedAddresses = userProfile?.addresses || [];

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast(t('errNameRequired'), 'error');
      return;
    }
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone && cleanPhone.length !== 10) {
      showToast(t('errPhoneInvalid'), 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await saveProfileChanges({ name: name.trim(), phone: cleanPhone });
    } catch {
      showToast(t('errAuthGeneric'), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const openAddAddressModal = () => {
    setEditingAddressId(null);
    setAddrLabel('');
    setAddrArea(storeSettings.deliveryAreas[0] || '');
    setAddrPin('');
    setAddrLine('');
    setAddrLandmark('');
    setAddrPhone(phone || '');
    setAddrDefault(savedAddresses.length === 0);
    setAddrError('');
    setAddressModalOpen(true);
    onModalHistoryPush?.('profile-address');
  };

  const openEditAddressModal = (addr: SavedAddress) => {
    setEditingAddressId(addr.id);
    setAddrLabel(addr.label);
    setAddrArea(addr.area || storeSettings.deliveryAreas[0] || '');
    setAddrPin(addr.pinCode || '');
    setAddrLine(addr.addressLine);
    setAddrLandmark(addr.landmark || '');
    setAddrPhone(addr.phone || '');
    setAddrDefault(addr.isDefault);
    setAddrError('');
    setAddressModalOpen(true);
    onModalHistoryPush?.('profile-address');
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddrError('');
    if (!addrArea.trim()) {
      setAddrError(t('errAreaRequired'));
      return;
    }
    if (!addrLine.trim()) {
      setAddrError(t('errAddressRequired'));
      return;
    }

    setAddrSaving(true);
    try {
      const nextEntry: SavedAddress = {
        id: editingAddressId || `addr-${Date.now()}`,
        label: addrLabel.trim() || (lang === 'bn' ? 'বাড়ি' : 'Home'),
        area: addrArea.trim(),
        pinCode: addrPin.replace(/\D/g, '').slice(0, 6),
        addressLine: addrLine.trim(),
        landmark: addrLandmark.trim(),
        phone: addrPhone.replace(/\D/g, '').slice(0, 10),
        isDefault: addrDefault,
      };

      let updated: SavedAddress[];
      if (editingAddressId) {
        updated = savedAddresses.map((item) =>
          item.id === editingAddressId ? nextEntry : item
        );
      } else {
        updated = [...savedAddresses, nextEntry];
      }

      if (nextEntry.isDefault) {
        updated = updated.map((item) => ({
          ...item,
          isDefault: item.id === nextEntry.id,
        }));
      }

      await saveUserAddresses(updated);
      setAddressModalOpen(false);
      showToast(t('addressSavedToast'), 'success');
    } catch {
      setAddrError(t('errAuthGeneric'));
    } finally {
      setAddrSaving(false);
    }
  };

  const handleSetDefaultAddress = async (id: string) => {
    const updated = savedAddresses.map((a) => ({
      ...a,
      isDefault: a.id === id,
    }));
    await saveUserAddresses(updated);
    showToast(t('addressSavedToast'), 'success');
  };

  const handleConfirmDeleteAddress = async () => {
    if (!deleteAddrId) return;
    const updated = savedAddresses.filter((a) => a.id !== deleteAddrId);
    await saveUserAddresses(updated);
    setDeleteAddrId(null);
  };

  const handleConfirmDeleteAccount = async () => {
    setDeleteAccountError('');
    if (needsReauth && !reauthPassword) {
      setDeleteAccountError(t('errWeakPassword'));
      return;
    }
    setDeletingAccount(true);
    try {
      const res = await deleteMyAccount(needsReauth ? reauthPassword : undefined);
      if (!res.ok && res.requiresRecentLogin) {
        setNeedsReauth(true);
        setDeletingAccount(false);
        return;
      }
      setDeleteAccountOpen(false);
    } catch {
      setDeleteAccountError(t('deleteAccountError'));
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-3 py-3 space-y-4 md:px-6 md:py-7 md:space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-lg md:text-2xl font-bold text-slate-900">
          {t('profileTitle')}
        </h1>
        <button
          type="button"
          onClick={() => {
            setLogoutConfirmOpen(true);
            onModalHistoryPush?.('profile-logout');
          }}
          className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-red-50 hover:text-red-700 hover:border-red-200 text-sm font-semibold text-slate-700 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>{t('logout')}</span>
        </button>
      </div>

      {/* Personal Details Form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-slate-200 rounded-xl p-4 md:p-5 space-y-4"
      >
        <div className="flex items-center gap-2 text-base font-bold text-slate-900">
          <UserIcon className="w-5 h-5 text-[#0078ad]" />
          <span>{t('customerSection').replace(/^2\.\s*/, '')}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="profile-name"
              className="block text-[13px] font-semibold text-slate-700 mb-1"
            >
              {t('fullNameLabel')} *
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
            />
          </div>

          <div>
            <label
              htmlFor="profile-phone"
              className="block text-[13px] font-semibold text-slate-700 mb-1"
            >
              {t('phoneLabel')}
            </label>
            <input
              id="profile-phone"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder={t('phonePlaceholder')}
              className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[13px] font-semibold text-slate-700 mb-1">
              {t('emailLabel')}
            </label>
            <input
              type="email"
              readOnly
              value={userProfile?.email || user?.email || ''}
              className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-600"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 min-h-[44px] rounded-xl bg-[#0078ad] hover:bg-[#0c5273] disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer"
          >
            {savingProfile ? t('pleaseWait') : t('profileSaveBtn')}
          </button>
        </div>
      </form>

      {/* Saved Addresses */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 md:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <MapPin className="w-5 h-5 text-[#0078ad]" />
            <span>{t('savedAddressesTitle')}</span>
          </div>
          <button
            type="button"
            onClick={openAddAddressModal}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0078ad] text-sm font-bold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t('addNewAddressBtn')}</span>
          </button>
        </div>

        {savedAddresses.length === 0 ? (
          <p className="text-sm text-slate-600 py-2">{t('noSavedAddresses')}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {savedAddresses.map((addr) => (
              <div
                key={addr.id}
                className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                  addr.isDefault
                    ? 'border-[#0078ad] bg-sky-50/30'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-slate-900">{addr.label}</span>
                    {addr.isDefault && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0078ad] text-white text-[12px] font-bold">
                        <Check className="w-3 h-3" />
                        <span>{t('defaultBadge')}</span>
                      </span>
                    )}
                  </div>
                  <p className="text-[13px] font-semibold text-slate-800">
                    {addr.area}
                    {addr.pinCode ? ` · ${addr.pinCode}` : ''}
                  </p>
                  <p className="text-[13px] text-slate-600 leading-snug">
                    {addr.addressLine}
                    {addr.landmark ? ` (${addr.landmark})` : ''}
                  </p>
                  {addr.phone && (
                    <p className="text-[13px] text-slate-600 tabular-nums">{addr.phone}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100 flex-wrap">
                  {!addr.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefaultAddress(addr.id)}
                      className="inline-flex items-center gap-1 px-2.5 min-h-[38px] rounded-lg border border-slate-300 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Star className="w-3.5 h-3.5 text-amber-500" />
                      <span>{t('setAsDefaultLabel')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditAddressModal(addr)}
                    className="inline-flex items-center gap-1 px-2.5 min-h-[38px] rounded-lg border border-slate-300 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{t('editBtn')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteAddrId(addr.id);
                      onModalHistoryPush?.('profile-delete-addr');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 min-h-[38px] rounded-lg border border-red-200 text-[12px] font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t('deleteBtn')}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Language Preference */}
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

      {/* Danger Zone: Account Deletion (Play Store requirement) */}
      <section className="bg-white border border-red-200 rounded-xl p-4 md:p-5 space-y-3">
        <div className="flex items-center gap-2 text-base font-bold text-red-800">
          <ShieldAlert className="w-5 h-5 text-red-600" />
          <span>{t('dangerZoneTitle')}</span>
        </div>
        <p className="text-sm text-slate-600">{t('deleteAccountDesc')}</p>
        <button
          type="button"
          onClick={() => {
            setNeedsReauth(false);
            setReauthPassword('');
            setDeleteAccountError('');
            setDeleteAccountOpen(true);
            onModalHistoryPush?.('profile-delete-account');
          }}
          className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 text-red-800 text-sm font-bold transition-colors cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          <span>{t('deleteAccountBtn')}</span>
        </button>
      </section>

      {/* Add / Edit Address Modal */}
      {addressModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="address-modal-title"
        >
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col pb-safe">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 id="address-modal-title" className="text-base md:text-lg font-bold text-slate-900">
                {editingAddressId ? t('editAddressTitle') : t('addNewAddressBtn')}
              </h2>
              <button
                type="button"
                onClick={() => setAddressModalOpen(false)}
                aria-label={t('close')}
                className="min-w-[44px] min-h-[44px] rounded-lg text-slate-600 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAddress} className="p-5 space-y-3.5 overflow-y-auto">
              <div>
                <label className="block text-[13px] font-semibold text-slate-700 mb-1">
                  {t('addressTagLabel')}
                </label>
                <input
                  type="text"
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  placeholder={t('addressTagPlaceholder')}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1">
                    {t('selectAreaLabel')} *
                  </label>
                  <select
                    value={
                      storeSettings.deliveryAreas.includes(addrArea) ? addrArea : '__CUSTOM__'
                    }
                    onChange={(e) => {
                      if (e.target.value !== '__CUSTOM__') setAddrArea(e.target.value);
                    }}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                  >
                    {storeSettings.deliveryAreas.map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                    {!storeSettings.deliveryAreas.includes(addrArea) && addrArea && (
                      <option value="__CUSTOM__">{addrArea}</option>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1">
                    {t('pinCodeLabel')}
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={6}
                    value={addrPin}
                    onChange={(e) => setAddrPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder={t('pinCodePlaceholder')}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-semibold text-slate-700 mb-1">
                  {t('addressLabel')} *
                </label>
                <textarea
                  rows={2}
                  required
                  value={addrLine}
                  onChange={(e) => setAddrLine(e.target.value)}
                  placeholder={t('addressPlaceholder')}
                  className="w-full p-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1">
                    {t('landmarkLabel')}
                  </label>
                  <input
                    type="text"
                    value={addrLandmark}
                    onChange={(e) => setAddrLandmark(e.target.value)}
                    placeholder={t('landmarkPlaceholder')}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1">
                    {t('phoneLabel')}
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={addrPhone}
                    onChange={(e) => setAddrPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder={t('phonePlaceholder')}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 min-h-[44px] cursor-pointer text-sm font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={addrDefault}
                  onChange={(e) => setAddrDefault(e.target.checked)}
                  className="w-4 h-4 accent-[#0078ad]"
                />
                <span>{t('setAsDefaultLabel')}</span>
              </label>

              {addrError && (
                <p className="text-[13px] text-red-700 font-medium">{addrError}</p>
              )}

              <button
                type="submit"
                disabled={addrSaving}
                className="w-full min-h-[44px] rounded-xl bg-[#0078ad] hover:bg-[#0c5273] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
              >
                {addrSaving ? t('pleaseWait') : t('saveAddressBtn')}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Address */}
      <ConfirmModal
        open={deleteAddrId !== null}
        title={t('deleteAddressTitle')}
        description={t('deleteAddressDesc')}
        confirmLabel={t('deleteBtn')}
        cancelLabel={t('cancel')}
        destructive
        onConfirm={handleConfirmDeleteAddress}
        onClose={() => setDeleteAddrId(null)}
      />

      {/* Confirm Logout */}
      <ConfirmModal
        open={logoutConfirmOpen}
        title={t('logoutConfirmTitle')}
        description={t('logoutConfirmDesc')}
        confirmLabel={t('logout')}
        cancelLabel={t('cancel')}
        destructive
        onConfirm={async () => {
          setLogoutConfirmOpen(false);
          await logout();
        }}
        onClose={() => setLogoutConfirmOpen(false)}
      />

      {/* Confirm Account Deletion (with inline re-auth password prompt if required) */}
      <ConfirmModal
        open={deleteAccountOpen}
        title={t('deleteAccountTitle')}
        description={t('deleteAccountDesc')}
        confirmLabel={deletingAccount ? t('pleaseWait') : t('deleteAccountBtn')}
        cancelLabel={t('cancel')}
        destructive
        loading={deletingAccount}
        onConfirm={handleConfirmDeleteAccount}
        onClose={() => setDeleteAccountOpen(false)}
      >
        {needsReauth && (
          <div className="space-y-1.5">
            <label
              htmlFor="reauth-password"
              className="block text-[13px] font-semibold text-slate-800"
            >
              {t('deleteAccountReauthNote')}
            </label>
            <input
              id="reauth-password"
              type="password"
              value={reauthPassword}
              onChange={(e) => setReauthPassword(e.target.value)}
              placeholder={t('passwordPlaceholder')}
              className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>
        )}
        {deleteAccountError && (
          <p className="text-[13px] text-red-700 font-medium">{deleteAccountError}</p>
        )}
      </ConfirmModal>
    </div>
  );
}
