import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Globe, Lock, Mail, User as UserIcon, X } from 'lucide-react';
import { auth, db } from '../firebase.js';
import { useStore } from '../context/StoreContext';
import { translate } from '../i18n';
import type { Language } from '../types';

interface AuthModalProps {
  open: boolean;
  reason: 'checkout' | 'orders';
  onClose: () => void;
  onSuccess: () => void;
}

export function AuthModal({ open, reason, onClose, onSuccess }: AuthModalProps) {
  const { setPendingAuthLanguage, syncLanguageAfterAuth } = useStore();

  const [selectedLang, setSelectedLang] = useState<Language>('bn');
  const [tab, setTab] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const mt = (key: Parameters<typeof translate>[1]) => translate(selectedLang, key);

  const mapAuthError = (code?: string): string => {
    switch (code) {
      case 'auth/invalid-email':
        return mt('errInvalidEmail');
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return mt('errWrongPassword');
      case 'auth/email-already-in-use':
        return mt('errEmailInUse');
      case 'auth/weak-password':
        return mt('errWeakPassword');
      default:
        return mt('errAuthGeneric');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    const trimmedName = fullName.trim();

    if (tab === 'signup' && !trimmedName) {
      setError(mt('errNameRequired'));
      return;
    }

    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError(mt('errInvalidEmail'));
      return;
    }

    if (password.length < 6) {
      setError(mt('errWeakPassword'));
      return;
    }

    setLoading(true);
    setPendingAuthLanguage(selectedLang);
    try {
      if (tab === 'login') {
        const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
        await syncLanguageAfterAuth(
          cred.user.uid,
          selectedLang,
          cred.user.displayName || undefined,
          cred.user.email || trimmedEmail
        );
      } else {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(cred.user, { displayName: trimmedName }).catch(() => {});
        await setDoc(doc(db, 'users', cred.user.uid), {
          name: trimmedName,
          email: trimmedEmail,
          role: 'customer',
          language: selectedLang,
          active: true,
          createdAt: serverTimestamp(),
        });
        await syncLanguageAfterAuth(cred.user.uid, selectedLang, trimmedName, trimmedEmail);
      }

      onSuccess();
    } catch (err: unknown) {
      setPendingAuthLanguage(null);
      const firebaseCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : undefined;
      setError(mapAuthError(firebaseCode));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[94vh] flex flex-col">
        {/* Top Blue Banner */}
        <div className="bg-[#0078ad] text-white px-5 py-4 flex items-start justify-between gap-3">
          <div>
            <h2 id="auth-modal-title" className="text-lg font-bold leading-snug">
              {mt('authTitle')}
            </h2>
            <p className="text-xs text-sky-100 mt-0.5">
              {reason === 'checkout' ? mt('authSubtitleCheckout') : mt('authSubtitleOrders')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={mt('close')}
            className="p-1.5 rounded-lg text-sky-100 hover:bg-white/15 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Prominent Language Selector Toggle */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Globe className="w-3.5 h-3.5 text-[#0078ad]" />
              <span>{mt('chooseLanguage')}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/70 rounded-lg">
              <button
                type="button"
                onClick={() => setSelectedLang('bn')}
                className={`h-9 rounded-md text-sm font-bold transition-all cursor-pointer ${
                  selectedLang === 'bn'
                    ? 'bg-white text-[#0078ad] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setSelectedLang('en')}
                className={`h-9 rounded-md text-sm font-bold transition-all cursor-pointer ${
                  selectedLang === 'en'
                    ? 'bg-white text-[#0078ad] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                English
              </button>
            </div>
          </div>

          {/* Login / Create Account Tabs */}
          <div className="grid grid-cols-2 border-b border-slate-200">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
              }}
              className={`pb-2.5 text-sm font-bold border-b-2 transition-colors cursor-pointer ${
                tab === 'login'
                  ? 'border-[#0078ad] text-[#0078ad]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {mt('tabLogin')}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('signup');
                setError('');
              }}
              className={`pb-2.5 text-sm font-bold border-b-2 transition-colors cursor-pointer ${
                tab === 'signup'
                  ? 'border-[#0078ad] text-[#0078ad]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {mt('tabSignup')}
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            {tab === 'signup' && (
              <div>
                <label
                  htmlFor="auth-fullname"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {mt('fullNameLabel')}
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={mt('fullNamePlaceholder')}
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {mt('emailLabel')}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={mt('emailPlaceholder')}
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {mt('passwordLabel')}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mt('passwordPlaceholder')}
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0078ad]"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 rounded-xl bg-[#0078ad] hover:bg-[#0c5273] disabled:opacity-60 text-white font-bold text-sm transition-colors cursor-pointer"
            >
              {loading
                ? mt('pleaseWait')
                : tab === 'login'
                  ? mt('loginBtn')
                  : mt('signupBtn')}
            </button>

            {tab === 'signup' && (
              <p className="text-[11px] text-slate-500 text-center">
                {mt('instantAccountNote')}
              </p>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
