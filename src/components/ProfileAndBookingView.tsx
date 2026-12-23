import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bus,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Hotel,
  Lock,
  Plane,
  ShieldCheck,
  Train,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { authFetch } from '../lib/firebase.ts';
import { formatMoney } from '../lib/currency.ts';
import type {
  BookingDraft,
  CurrencyCode,
  DocumentCategory,
  PassengerDetailsPayload,
  SecureDocumentMeta,
  UserProfileData,
} from '../types/travel.ts';

interface ProfileAndBookingViewProps {
  user: FirebaseUser | null;
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  initialTab?: 'profile' | 'documents' | 'review';
  bookingDraft: BookingDraft | null;
  onClearDraft: () => void;
  onSignIn: () => void;
  onSaveReviewedBooking: (payload: {
    category: 'flight' | 'hotel' | 'train' | 'bus';
    provider: string;
    referenceCode?: string;
    title: string;
    travelDate: string;
    amountUsd: number;
    bookingUrl: string;
    status: string;
    details: Record<string, string | number | undefined>;
  }) => Promise<boolean>;
  onOpenBookings: () => void;
  onNotify: (message: string, type?: 'info' | 'error') => void;
}

const COUNTRY_CODES = ['+91', '+1', '+44', '+971', '+65', '+81', '+61', '+33', '+49'];

const DOC_TYPE_LABELS: Record<DocumentCategory, string> = {
  passport: 'Passport',
  national_id: 'Government / National ID',
  visa: 'Visa / Travel Permit',
  driving_license: 'Driving License',
  other: 'Other Provider-Required Doc',
};

const MAX_UPLOAD_BYTES = 2.5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);

function isSafeExternalUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function maskNumberPreview(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9]/g, '');
  if (!cleaned) return '';
  if (cleaned.length <= 4) return '•'.repeat(cleaned.length);
  return `${'•'.repeat(Math.min(cleaned.length - 4, 8))}${cleaned.slice(-4).toUpperCase()}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function categoryIcon(category: BookingDraft['category']) {
  if (category === 'flight') return Plane;
  if (category === 'hotel') return Hotel;
  if (category === 'train') return Train;
  return Bus;
}

function requiredDocsGuide(category: BookingDraft['category']): string[] {
  if (category === 'flight') {
    return [
      'Domestic flights: Government-issued photo ID carried at the airport.',
      'International flights: Valid Passport (and Visa where applicable). Upload only if required by the airline/booking provider.',
    ];
  }
  if (category === 'hotel') {
    return [
      'Valid government photo ID (or passport for international guests) presented at check-in according to hotel policy.',
      'Advance upload is typically not required before check-in.',
    ];
  }
  if (category === 'train') {
    return [
      'Government photo ID carried during the journey for ticket inspection.',
      'Additional details (e.g., berth/coach preference) are completed on the official railway portal.',
    ];
  }
  return [
    'Valid photo ID may be requested during boarding by the bus operator.',
    'Document upload is generally not needed for standard bus bookings.',
  ];
}

export function ProfileAndBookingView({
  user,
  currency,
  rates,
  initialTab = 'profile',
  bookingDraft,
  onClearDraft,
  onSignIn,
  onSaveReviewedBooking,
  onOpenBookings,
  onNotify,
}: ProfileAndBookingViewProps) {
  const [tab, setTab] = useState<'profile' | 'documents' | 'review'>(
    bookingDraft ? 'review' : initialTab,
  );

  // Profile state
  const [profile, setProfile] = useState<UserProfileData>({
    fullName: '',
    countryCode: '+91',
    mobileNumber: '',
    email: '',
    dateOfBirth: '',
    country: 'India',
    emergencyContactName: '',
    emergencyContactPhone: '',
    autoFillConsent: true,
  });
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [editingProfile, setEditingProfile] = useState(true);

  // Secure documents state
  const [documents, setDocuments] = useState<SecureDocumentMeta[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [uploadType, setUploadType] = useState<DocumentCategory>('passport');
  const [uploadDocNumber, setUploadDocNumber] = useState('');
  const [uploadRetention, setUploadRetention] = useState(90);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Booking review & passenger state
  const [activeDraft, setActiveDraft] = useState<BookingDraft | null>(bookingDraft);
  const [passenger, setPassenger] = useState<PassengerDetailsPayload>({
    fullName: '',
    countryCode: '+91',
    mobileNumber: '',
    email: '',
    dateOfBirth: '',
    gender: '',
    age: 30,
    guestCount: 2,
    maskedIdNote: '',
    providerRequirementsNote: '',
    attachedDocumentIds: [],
    documentConsentConfirmed: false,
    externalSubmissionConfirmed: false,
  });
  const [idNumberInput, setIdNumberInput] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewOutcome, setReviewOutcome] = useState<{
    status: 'pending_external' | 'failed';
    message: string;
    providerUrl: string;
    providerName: string;
  } | null>(null);

  useEffect(() => {
    if (bookingDraft) {
      setActiveDraft(bookingDraft);
      setTab('review');
      setReviewOutcome(null);
      setPassenger((prev) => ({
        ...prev,
        attachedDocumentIds: [],
        documentConsentConfirmed: false,
        externalSubmissionConfirmed: false,
      }));
    }
  }, [bookingDraft]);

  // Fetch profile & documents when signed in
  useEffect(() => {
    if (!user) {
      setDocuments([]);
      return;
    }
    let cancelled = false;
    setProfileLoading(true);
    setDocsLoading(true);

    Promise.all([authFetch('/api/profile'), authFetch('/api/documents')])
      .then(async ([profRes, docRes]) => {
        if (cancelled) return;
        if (profRes.ok) {
          const data = await profRes.json();
          if (data.profile) {
            setProfile(data.profile as UserProfileData);
            if (data.profile.fullName) setEditingProfile(false);
          }
        }
        if (docRes.ok) {
          const data = await docRes.json();
          setDocuments((data.documents ?? []) as SecureDocumentMeta[]);
        }
      })
      .catch(() => {
        if (!cancelled) onNotify('Could not load saved profile details.', 'error');
      })
      .finally(() => {
        if (!cancelled) {
          setProfileLoading(false);
          setDocsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    setProfileSaving(true);
    try {
      const res = await authFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify(profile),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save profile.');
      setProfile(data.profile as UserProfileData);
      setEditingProfile(false);
      onNotify('Profile saved securely.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save profile.', 'error');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleAutoFill = () => {
    if (!profile.autoFillConsent) {
      onNotify('Enable auto-fill permission in My Profile to use saved details.', 'info');
      return;
    }
    if (!profile.fullName && !profile.email && !profile.mobileNumber) {
      onNotify('Save your profile details first to use auto-fill.', 'info');
      return;
    }
    setPassenger((prev) => ({
      ...prev,
      fullName: profile.fullName || prev.fullName,
      countryCode: profile.countryCode || prev.countryCode,
      mobileNumber: profile.mobileNumber || prev.mobileNumber,
      email: profile.email || prev.email,
      dateOfBirth: profile.dateOfBirth || prev.dateOfBirth,
      // Explicitly NEVER auto-attach documents or auto-check consents
      attachedDocumentIds: [],
      documentConsentConfirmed: false,
      externalSubmissionConfirmed: false,
    }));
    onNotify('Basic profile details filled. Please review before continuing; documents are never auto-attached.');
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    if (!uploadFile) {
      onNotify('Please select a PDF, JPG, or PNG file.', 'error');
      return;
    }
    if (!ALLOWED_MIME_TYPES.has(uploadFile.type)) {
      onNotify('Only PDF, JPG, and PNG files are accepted.', 'error');
      return;
    }
    if (uploadFile.size > MAX_UPLOAD_BYTES) {
      onNotify('File exceeds the 2.5 MB maximum upload size.', 'error');
      return;
    }

    setUploading(true);
    try {
      const contentBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result ?? '');
          const commaIdx = result.indexOf(',');
          resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
        };
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(uploadFile);
      });

      const res = await authFetch('/api/documents', {
        method: 'POST',
        body: JSON.stringify({
          documentType: uploadType,
          filename: uploadFile.name,
          mimeType: uploadFile.type,
          contentBase64,
          documentNumber: uploadDocNumber.trim() || undefined,
          retentionDays: uploadRetention,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Document upload failed.');
      setDocuments((prev) => [data.document as SecureDocumentMeta, ...prev]);
      setUploadFile(null);
      setUploadDocNumber('');
      onNotify('Document encrypted and saved privately.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to upload document.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDownloadDocument = async (doc: SecureDocumentMeta) => {
    try {
      const res = await authFetch(`/api/documents/${doc.id}/download`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({ error: 'Download failed.' }));
        throw new Error(data.error || 'Unable to download document.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.originalFilename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Download failed.', 'error');
    }
  };

  const handleDeleteDocument = async (docId: number) => {
    try {
      const res = await authFetch(`/api/documents/${docId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
      setPassenger((prev) => ({
        ...prev,
        attachedDocumentIds: (prev.attachedDocumentIds ?? []).filter((id) => id !== docId),
      }));
      onNotify('Document permanently deleted.');
    } catch {
      onNotify('Could not delete document.', 'error');
    }
  };

  const toggleDocAttachment = (docId: number) => {
    setPassenger((prev) => {
      const current = prev.attachedDocumentIds ?? [];
      const next = current.includes(docId)
        ? current.filter((id) => id !== docId)
        : [...current, docId];
      return {
        ...prev,
        attachedDocumentIds: next,
        documentConsentConfirmed: next.length === 0 ? false : prev.documentConsentConfirmed,
      };
    });
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDraft) return;
    if (!user) {
      onSignIn();
      return;
    }
    if (!passenger.fullName.trim() || !passenger.mobileNumber.trim()) {
      onNotify('Please provide passenger/guest name and contact number.', 'error');
      return;
    }
    if (
      (activeDraft.category === 'flight' || activeDraft.category === 'hotel') &&
      !passenger.email.trim()
    ) {
      onNotify('Please provide a valid email address.', 'error');
      return;
    }
    if ((passenger.attachedDocumentIds?.length ?? 0) > 0 && !passenger.documentConsentConfirmed) {
      onNotify('Please confirm consent before referencing selected documents.', 'error');
      return;
    }
    if (!passenger.externalSubmissionConfirmed) {
      onNotify('Please confirm you have reviewed all details before continuing.', 'error');
      return;
    }

    setSubmittingReview(true);
    try {
      const maskedId = maskNumberPreview(idNumberInput);
      const ok = await onSaveReviewedBooking({
        category: activeDraft.category,
        provider: activeDraft.provider,
        referenceCode: activeDraft.referenceCode || 'PENDING-PROVIDER',
        title: activeDraft.title,
        travelDate: activeDraft.travelDate,
        amountUsd: activeDraft.amountUsd,
        bookingUrl: isSafeExternalUrl(activeDraft.bookingUrl) ? activeDraft.bookingUrl : '',
        status: 'Pending External Provider Confirmation',
        details: {
          ...(activeDraft.details ?? {}),
          passengerName: passenger.fullName.trim(),
          contactPhone: `${passenger.countryCode} ${passenger.mobileNumber.trim()}`,
          contactEmail: passenger.email.trim() || undefined,
          dateOfBirth: passenger.dateOfBirth || undefined,
          gender: passenger.gender || undefined,
          age:
            activeDraft.category === 'train' || activeDraft.category === 'bus'
              ? passenger.age
              : undefined,
          guests: activeDraft.category === 'hotel' ? passenger.guestCount : undefined,
          maskedIdRef: maskedId || undefined,
          providerNote: passenger.providerRequirementsNote?.trim() || undefined,
          selectedDocCount: passenger.attachedDocumentIds?.length || undefined,
        },
      });

      if (ok) {
        setReviewOutcome({
          status: 'pending_external',
          message:
            'Your reviewed passenger details are saved in My Bookings with status "Pending External Provider Confirmation". TripMate AI never issues fake tickets or PNRs — complete checkout on the official provider site to receive your real confirmation.',
          providerUrl: isSafeExternalUrl(activeDraft.bookingUrl) ? activeDraft.bookingUrl : '',
          providerName: activeDraft.provider,
        });
      } else {
        setReviewOutcome({
          status: 'failed',
          message: 'Could not save your booking review right now. Please try again.',
          providerUrl: isSafeExternalUrl(activeDraft.bookingUrl) ? activeDraft.bookingUrl : '',
          providerName: activeDraft.provider,
        });
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  const DraftIcon = activeDraft ? categoryIcon(activeDraft.category) : ClipboardCheck;

  return (
    <div className="min-h-screen bg-[#F5F8FC] pb-16">
      {/* Matching Navy Header */}
      <section className="bg-gradient-to-br from-[#001B3D] via-[#002B50] to-[#0B3B5E] text-white border-b border-[#00D6C9]/20">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00D6C9] mb-2">
                <ShieldCheck className="w-4 h-4" /> Protected Account Hub
              </div>
              <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight">
                My <span className="text-[#00D6C9]">Profile</span> &amp; Booking Details
              </h1>
              <p className="text-sm text-white/80 mt-2 max-w-2xl">
                Manage your traveller profile, encrypted travel documents, and passenger review checklists before proceeding to external booking providers.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {([
                { id: 'profile', label: 'My Profile', icon: UserCheck },
                { id: 'documents', label: 'Secure Documents', icon: Lock },
                { id: 'review', label: 'Booking Review', icon: ClipboardCheck },
              ] as const).map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                      active
                        ? 'bg-[#00D6C9] text-[#001B3D] shadow-[0_6px_18px_-4px_rgba(0,214,201,0.5)]'
                        : 'bg-[#001B3D]/60 text-white/85 border border-white/15 hover:border-[#00D6C9]/60'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {t.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
        {!user && (
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-8 text-center space-y-3 shadow-sm">
            <Lock className="w-8 h-8 text-[#0D9488] mx-auto" />
            <h2 className="font-display font-bold text-xl text-[#001B3D]">
              Sign in to protect your profile &amp; travel documents
            </h2>
            <p className="text-sm text-[#475569] max-w-lg mx-auto">
              Personal contact details and uploaded documents are restricted strictly to your authenticated account and encrypted on the server.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="mt-2 px-6 py-2.5 rounded-xl bg-[#001B3D] hover:bg-[#002B50] text-[#00D6C9] text-sm font-semibold cursor-pointer"
            >
              Sign In with Google
            </button>
          </div>
        )}

        {/* TAB 1: MY PROFILE */}
        {user && tab === 'profile' && (
          <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F1F5F9]">
              <div>
                <h2 className="font-display font-bold text-xl text-[#001B3D]">Traveller Profile</h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Only basic contact fields are collected here. Date of birth and emergency contact are optional.
                </p>
              </div>
              {!editingProfile && (
                <button
                  type="button"
                  onClick={() => setEditingProfile(true)}
                  className="px-4 py-2 rounded-lg border border-[#00D6C9] text-[#0F766E] hover:bg-[#F0FDFA] text-xs font-semibold cursor-pointer"
                >
                  Edit Profile
                </button>
              )}
            </div>

            {profileLoading ? (
              <p className="text-sm text-[#64748B]">Loading profile...</p>
            ) : (
              <form onSubmit={handleSaveProfile} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block">
                    <span className="text-xs font-semibold text-[#334155]">Full Name *</span>
                    <input
                      type="text"
                      required
                      disabled={!editingProfile}
                      value={profile.fullName}
                      onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                      placeholder="As shown on travel ID"
                      className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] disabled:bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#001B3D] focus:border-[#00D6C9] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-semibold text-[#334155]">Email Address *</span>
                    <input
                      type="email"
                      required
                      disabled={!editingProfile}
                      value={profile.email}
                      onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                      placeholder="you@example.com"
                      className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] disabled:bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#001B3D] focus:border-[#00D6C9] focus:outline-none"
                    />
                  </label>

                  <div className="block">
                    <span className="text-xs font-semibold text-[#334155]">Mobile Number *</span>
                    <div className="mt-1.5 flex gap-2">
                      <select
                        disabled={!editingProfile}
                        value={profile.countryCode}
                        onChange={(e) => setProfile({ ...profile, countryCode: e.target.value })}
                        className="w-24 rounded-xl border border-[#CBD5E1] disabled:bg-[#F8FAFC] bg-white px-2.5 py-2.5 text-sm font-mono text-[#001B3D]"
                      >
                        {COUNTRY_CODES.map((code) => (
                          <option key={code} value={code}>
                            {code}
                          </option>
                        ))}
                      </select>
                      <input
                        type="tel"
                        disabled={!editingProfile}
                        value={profile.mobileNumber}
                        onChange={(e) => setProfile({ ...profile, mobileNumber: e.target.value })}
                        placeholder="98765 43210"
                        className="flex-1 rounded-xl border border-[#CBD5E1] disabled:bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-mono text-[#001B3D] focus:border-[#00D6C9] focus:outline-none"
                      />
                    </div>
                  </div>

                  <label className="block">
                    <span className="text-xs font-semibold text-[#334155]">Country</span>
                    <input
                      type="text"
                      disabled={!editingProfile}
                      value={profile.country}
                      onChange={(e) => setProfile({ ...profile, country: e.target.value })}
                      placeholder="India"
                      className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] disabled:bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#001B3D] focus:border-[#00D6C9] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-semibold text-[#334155]">
                      Date of Birth <span className="text-[#64748B] font-normal">(only when required)</span>
                    </span>
                    <input
                      type="date"
                      disabled={!editingProfile}
                      value={profile.dateOfBirth}
                      onChange={(e) => setProfile({ ...profile, dateOfBirth: e.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] disabled:bg-[#F8FAFC] px-3.5 py-2.5 text-sm tabular-nums text-[#001B3D] focus:border-[#00D6C9] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-semibold text-[#334155]">
                      Emergency Contact Name <span className="text-[#64748B] font-normal">(optional)</span>
                    </span>
                    <input
                      type="text"
                      disabled={!editingProfile}
                      value={profile.emergencyContactName}
                      onChange={(e) =>
                        setProfile({ ...profile, emergencyContactName: e.target.value })
                      }
                      placeholder="Family member or friend"
                      className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] disabled:bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#001B3D] focus:border-[#00D6C9] focus:outline-none"
                    />
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="text-xs font-semibold text-[#334155]">
                      Emergency Contact Phone <span className="text-[#64748B] font-normal">(optional)</span>
                    </span>
                    <input
                      type="tel"
                      disabled={!editingProfile}
                      value={profile.emergencyContactPhone}
                      onChange={(e) =>
                        setProfile({ ...profile, emergencyContactPhone: e.target.value })
                      }
                      placeholder="+91 98765 00000"
                      className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] disabled:bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-mono text-[#001B3D] focus:border-[#00D6C9] focus:outline-none"
                    />
                  </label>
                </div>

                <label className="flex items-start gap-3 p-4 rounded-xl bg-[#F0FDFA] border border-[#00D6C9]/40 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!editingProfile}
                    checked={profile.autoFillConsent}
                    onChange={(e) =>
                      setProfile({ ...profile, autoFillConsent: e.target.checked })
                    }
                    className="mt-0.5 accent-[#0D9488]"
                  />
                  <span className="text-xs text-[#0F766E] leading-relaxed">
                    <strong>Allow Auto-Fill for Basic Profile Details:</strong> Permit TripMate AI to pre-fill name, email, and phone on booking review forms. Sensitive documents are <strong>never</strong> reused automatically without your explicit consent.
                  </span>
                </label>

                {editingProfile && (
                  <div className="flex justify-end gap-3">
                    <button
                      type="submit"
                      disabled={profileSaving}
                      className="px-6 py-2.5 rounded-xl bg-[#00D6C9] hover:bg-[#19E3D6] disabled:opacity-60 text-[#001B3D] text-sm font-bold cursor-pointer shadow-[0_6px_18px_-4px_rgba(0,214,201,0.5)]"
                    >
                      {profileSaving ? 'Saving...' : 'Save Profile'}
                    </button>
                  </div>
                )}
              </form>
            )}
          </section>
        )}

        {/* TAB 2: SECURE DOCUMENTS */}
        {user && tab === 'documents' && (
          <div className="space-y-6">
            <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-2xl p-5 text-xs text-[#92400E] space-y-1.5">
              <div className="font-semibold flex items-center gap-1.5 text-sm">
                <ShieldCheck className="w-4 h-4" /> Document Privacy &amp; Retention Notice
              </div>
              <p>
                Upload identity documents <strong>only when specifically required</strong> by your airline or travel provider. Files are validated (PDF, JPG, or PNG · max 2.5 MB), encrypted privately on the server, never exposed via public URLs, automatically deleted after your chosen retention period, and ID numbers are stored masked (last 4 characters only).
              </p>
            </div>

            <form
              onSubmit={handleUploadDocument}
              className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm space-y-4"
            >
              <h2 className="font-display font-bold text-lg text-[#001B3D] flex items-center gap-2">
                <Upload className="w-5 h-5 text-[#0D9488]" /> Upload Required Document
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <label className="block">
                  <span className="text-xs font-semibold text-[#334155]">Document Type</span>
                  <select
                    value={uploadType}
                    onChange={(e) => setUploadType(e.target.value as DocumentCategory)}
                    className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#001B3D]"
                  >
                    {Object.entries(DOC_TYPE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-[#334155]">
                    ID Number <span className="font-normal text-[#64748B]">(optional, masked)</span>
                  </span>
                  <input
                    type="password"
                    value={uploadDocNumber}
                    onChange={(e) => setUploadDocNumber(e.target.value)}
                    placeholder="Only last 4 kept"
                    className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3 py-2.5 text-sm text-[#001B3D]"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-[#334155]">Retention Period</span>
                  <select
                    value={uploadRetention}
                    onChange={(e) => setUploadRetention(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm text-[#001B3D]"
                  >
                    <option value={30}>Auto-delete after 30 days</option>
                    <option value={90}>Auto-delete after 90 days</option>
                    <option value={365}>Auto-delete after 1 year</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-[#334155]">
                    File (PDF / JPG / PNG · max 2.5 MB)
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,image/jpeg,image/png"
                    onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                    className="mt-1.5 w-full text-xs text-[#334155] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#001B3D] file:text-[#00D6C9] file:text-xs file:font-semibold hover:file:bg-[#002B50] cursor-pointer"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs text-[#64748B]">
                  {uploadFile
                    ? `Selected: ${uploadFile.name} (${formatBytes(uploadFile.size)})`
                    : 'No file selected.'}
                </span>
                <button
                  type="submit"
                  disabled={uploading || !uploadFile}
                  className="px-5 py-2.5 rounded-xl bg-[#001B3D] hover:bg-[#002B50] disabled:opacity-50 text-[#00D6C9] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  {uploading ? 'Encrypting & Saving...' : 'Encrypt & Store Securely'}
                </button>
              </div>
            </form>

            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm space-y-4">
              <h3 className="font-display font-bold text-lg text-[#001B3D]">
                Stored Encrypted Documents
              </h3>
              {docsLoading ? (
                <p className="text-sm text-[#64748B]">Loading documents...</p>
              ) : documents.length === 0 ? (
                <p className="text-sm text-[#64748B]">
                  No documents stored yet. Only upload a document if a booking provider explicitly requires it.
                </p>
              ) : (
                <div className="divide-y divide-[#F1F5F9]">
                  {documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <FileText className="w-5 h-5 text-[#0D9488] shrink-0 mt-0.5" />
                        <div>
                          <div className="font-semibold text-sm text-[#001B3D]">
                            {DOC_TYPE_LABELS[doc.documentType]} · {doc.originalFilename}
                          </div>
                          <div className="text-xs text-[#64748B] flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5">
                            <span>{formatBytes(doc.sizeBytes)}</span>
                            {doc.maskedNumber && (
                              <span className="font-mono text-[#0B1F3A]">
                                ID: {doc.maskedNumber}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" /> Expires{' '}
                              {doc.expiresAt.slice(0, 10)}
                            </span>
                            <span className="text-[#0F766E] font-medium">Encrypted</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleDownloadDocument(doc)}
                          className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] hover:border-[#00D6C9] text-xs font-semibold text-[#001B3D] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" /> Download
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteDocument(doc.id)}
                          aria-label="Delete document"
                          className="px-3 py-1.5 rounded-lg border border-[#FECACA] text-[#DC2626] hover:bg-[#FEF2F2] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: BOOKING REVIEW & PASSENGER DETAILS */}
        {user && tab === 'review' && (
          <div className="space-y-6">
            {reviewOutcome ? (
              <div
                className={`rounded-2xl p-6 sm:p-8 border shadow-sm space-y-4 ${
                  reviewOutcome.status === 'pending_external'
                    ? 'bg-white border-[#00D6C9]/50'
                    : 'bg-[#FEF2F2] border-[#FECACA]'
                }`}
              >
                <div className="flex items-start gap-3">
                  {reviewOutcome.status === 'pending_external' ? (
                    <CheckCircle2 className="w-7 h-7 text-[#0D9488] shrink-0" />
                  ) : (
                    <AlertTriangle className="w-7 h-7 text-[#DC2626] shrink-0" />
                  )}
                  <div className="space-y-2">
                    <h2 className="font-display font-bold text-xl text-[#001B3D]">
                      {reviewOutcome.status === 'pending_external'
                        ? 'Pending External Provider Confirmation'
                        : 'Booking Review Failed'}
                    </h2>
                    <p className="text-sm text-[#475569] leading-relaxed">
                      {reviewOutcome.message}
                    </p>
                    <div className="text-xs font-mono text-[#64748B]">
                      Status:{' '}
                      <strong className="text-[#0B1F3A]">
                        {reviewOutcome.status === 'pending_external'
                          ? 'Pending External Confirmation (No PNR issued yet)'
                          : 'Failed — not saved'}
                      </strong>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 pt-2">
                  {reviewOutcome.providerUrl && (
                    <a
                      href={reviewOutcome.providerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-5 py-2.5 rounded-xl bg-[#00D6C9] hover:bg-[#19E3D6] text-[#001B3D] text-sm font-bold inline-flex items-center gap-2"
                    >
                      Continue to {reviewOutcome.providerName}{' '}
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={onOpenBookings}
                    className="px-5 py-2.5 rounded-xl bg-[#001B3D] text-white text-sm font-semibold cursor-pointer"
                  >
                    View My Bookings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReviewOutcome(null);
                      setActiveDraft(null);
                      onClearDraft();
                    }}
                    className="px-4 py-2.5 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#334155] cursor-pointer"
                  >
                    Close Review
                  </button>
                </div>
              </div>
            ) : !activeDraft ? (
              <div className="bg-white border border-[#E2E8F0] rounded-2xl p-10 text-center space-y-3 shadow-sm">
                <ClipboardCheck className="w-10 h-10 text-[#0D9488] mx-auto" />
                <h2 className="font-display font-bold text-xl text-[#001B3D]">
                  No Booking Selected for Review
                </h2>
                <p className="text-sm text-[#475569] max-w-lg mx-auto">
                  Select <strong>Save Ref</strong> on any result in <strong>Flights</strong>, <strong>Hotels</strong>, <strong>Trains</strong>, or <strong>Buses</strong> to open the passenger details &amp; booking review screen here with profile auto-fill.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmitReview} className="space-y-6">
                {/* Summary Card */}
                <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-[#001B3D] text-[#00D6C9] shrink-0">
                      <DraftIcon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
                        {activeDraft.category} Booking Review · {activeDraft.provider}
                      </div>
                      <h2 className="font-display font-bold text-xl text-[#001B3D] mt-0.5">
                        {activeDraft.title}
                      </h2>
                      <div className="text-xs text-[#64748B] mt-1">
                        Travel Date:{' '}
                        <span className="font-mono text-[#001B3D]">{activeDraft.travelDate}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <div className="text-[11px] uppercase tracking-wider text-[#64748B]">
                      Est. Price ({currency})
                    </div>
                    <div className="font-mono font-bold text-2xl text-[#001B3D] tabular-nums">
                      {formatMoney(activeDraft.amountUsd, currency, rates)}
                    </div>
                  </div>
                </div>

                {/* Passenger Form */}
                <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F1F5F9]">
                    <h3 className="font-display font-bold text-lg text-[#001B3D] capitalize">
                      {activeDraft.category === 'hotel' ? 'Guest Details' : 'Passenger Details'}
                    </h3>
                    <button
                      type="button"
                      onClick={handleAutoFill}
                      className="px-3.5 py-1.5 rounded-lg bg-[#F0FDFA] border border-[#00D6C9]/60 text-[#0F766E] hover:bg-[#CCFBF1] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <UserCheck className="w-3.5 h-3.5" /> Auto-Fill from My Profile
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block">
                      <span className="text-xs font-semibold text-[#334155]">
                        {activeDraft.category === 'hotel'
                          ? 'Guest Full Name *'
                          : 'Passenger Full Name *'}
                      </span>
                      <input
                        type="text"
                        required
                        value={passenger.fullName}
                        onChange={(e) => setPassenger({ ...passenger, fullName: e.target.value })}
                        placeholder="Full name as on official ID"
                        className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm text-[#001B3D]"
                      />
                    </label>

                    <div className="block">
                      <span className="text-xs font-semibold text-[#334155]">Contact Number *</span>
                      <div className="mt-1.5 flex gap-2">
                        <select
                          value={passenger.countryCode}
                          onChange={(e) =>
                            setPassenger({ ...passenger, countryCode: e.target.value })
                          }
                          className="w-24 rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-2.5 text-sm font-mono text-[#001B3D]"
                        >
                          {COUNTRY_CODES.map((code) => (
                            <option key={code} value={code}>
                              {code}
                            </option>
                          ))}
                        </select>
                        <input
                          type="tel"
                          required
                          value={passenger.mobileNumber}
                          onChange={(e) =>
                            setPassenger({ ...passenger, mobileNumber: e.target.value })
                          }
                          placeholder="Mobile number"
                          className="flex-1 rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm font-mono text-[#001B3D]"
                        />
                      </div>
                    </div>

                    {(activeDraft.category === 'flight' ||
                      activeDraft.category === 'hotel' ||
                      activeDraft.category === 'train') && (
                      <label className="block">
                        <span className="text-xs font-semibold text-[#334155]">
                          Email Address{' '}
                          {activeDraft.category === 'train' ? '(optional)' : '*'}
                        </span>
                        <input
                          type="email"
                          required={activeDraft.category !== 'train'}
                          value={passenger.email}
                          onChange={(e) => setPassenger({ ...passenger, email: e.target.value })}
                          placeholder="you@example.com"
                          className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm text-[#001B3D]"
                        />
                      </label>
                    )}

                    {activeDraft.category === 'flight' && (
                      <>
                        <label className="block">
                          <span className="text-xs font-semibold text-[#334155]">
                            Date of Birth <span className="font-normal text-[#64748B]">(when required)</span>
                          </span>
                          <input
                            type="date"
                            value={passenger.dateOfBirth}
                            onChange={(e) =>
                              setPassenger({ ...passenger, dateOfBirth: e.target.value })
                            }
                            className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm tabular-nums text-[#001B3D]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs font-semibold text-[#334155]">
                            Gender <span className="font-normal text-[#64748B]">(when required by airline)</span>
                          </span>
                          <select
                            value={passenger.gender}
                            onChange={(e) =>
                              setPassenger({
                                ...passenger,
                                gender: e.target.value as PassengerDetailsPayload['gender'],
                              })
                            }
                            className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#001B3D]"
                          >
                            <option value="">Not specified</option>
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                            <option value="Other">Other</option>
                            <option value="Prefer not to say">Prefer not to say</option>
                          </select>
                        </label>
                        <label className="block">
                          <span className="text-xs font-semibold text-[#334155]">
                            ID / Passport Reference{' '}
                            <span className="font-normal text-[#64748B]">(only if required; masked)</span>
                          </span>
                          <input
                            type="password"
                            value={idNumberInput}
                            onChange={(e) => setIdNumberInput(e.target.value)}
                            placeholder="Only last 4 shown"
                            className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm text-[#001B3D]"
                          />
                        </label>
                      </>
                    )}

                    {activeDraft.category === 'hotel' && (
                      <label className="block">
                        <span className="text-xs font-semibold text-[#334155]">
                          Number of Guests *
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={12}
                          value={passenger.guestCount ?? 2}
                          onChange={(e) =>
                            setPassenger({
                              ...passenger,
                              guestCount: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm tabular-nums text-[#001B3D]"
                        />
                      </label>
                    )}

                    {(activeDraft.category === 'train' || activeDraft.category === 'bus') && (
                      <>
                        <label className="block">
                          <span className="text-xs font-semibold text-[#334155]">Age *</span>
                          <input
                            type="number"
                            min={1}
                            max={120}
                            required
                            value={passenger.age ?? 30}
                            onChange={(e) =>
                              setPassenger({
                                ...passenger,
                                age: Math.max(1, Number(e.target.value) || 1),
                              })
                            }
                            className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm tabular-nums text-[#001B3D]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs font-semibold text-[#334155]">
                            Gender{' '}
                            <span className="font-normal text-[#64748B]">(when required)</span>
                          </span>
                          <select
                            value={passenger.gender}
                            onChange={(e) =>
                              setPassenger({
                                ...passenger,
                                gender: e.target.value as PassengerDetailsPayload['gender'],
                              })
                            }
                            className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#001B3D]"
                          >
                            <option value="">Not specified</option>
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                            <option value="Other">Other</option>
                            <option value="Prefer not to say">Prefer not to say</option>
                          </select>
                        </label>
                      </>
                    )}

                    {activeDraft.category === 'train' && (
                      <label className="block sm:col-span-2">
                        <span className="text-xs font-semibold text-[#334155]">
                          Railway Provider Notes <span className="font-normal text-[#64748B]">(optional, e.g., berth preference)</span>
                        </span>
                        <input
                          type="text"
                          value={passenger.providerRequirementsNote ?? ''}
                          onChange={(e) =>
                            setPassenger({
                              ...passenger,
                              providerRequirementsNote: e.target.value,
                            })
                          }
                          placeholder="e.g., Lower berth preference"
                          className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2.5 text-sm text-[#001B3D]"
                        />
                      </label>
                    )}
                  </div>
                </div>

                {/* Required Documents & Consent */}
                <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm space-y-4">
                  <h3 className="font-display font-bold text-lg text-[#001B3D]">
                    Required Documents &amp; Final Review
                  </h3>
                  <ul className="text-xs text-[#475569] space-y-1">
                    {requiredDocsGuide(activeDraft.category).map((line) => (
                      <li key={line}>· {line}</li>
                    ))}
                  </ul>

                  {documents.length > 0 && (
                    <div className="pt-2 space-y-2">
                      <div className="text-xs font-semibold text-[#334155]">
                        Optionally reference a stored document (never auto-selected):
                      </div>
                      <div className="space-y-1.5">
                        {documents.map((doc) => {
                          const checked = (passenger.attachedDocumentIds ?? []).includes(doc.id);
                          return (
                            <label
                              key={doc.id}
                              className="flex items-center gap-2.5 p-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-xs cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleDocAttachment(doc.id)}
                                className="accent-[#0D9488]"
                              />
                              <span className="font-medium text-[#001B3D]">
                                {DOC_TYPE_LABELS[doc.documentType]}
                              </span>
                              <span className="text-[#64748B] truncate">
                                ({doc.originalFilename}
                                {doc.maskedNumber ? ` · ${doc.maskedNumber}` : ''})
                              </span>
                            </label>
                          );
                        })}
                      </div>
                      {(passenger.attachedDocumentIds?.length ?? 0) > 0 && (
                        <label className="flex items-start gap-2.5 text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] p-3 rounded-lg cursor-pointer">
                          <input
                            type="checkbox"
                            checked={passenger.documentConsentConfirmed}
                            onChange={(e) =>
                              setPassenger({
                                ...passenger,
                                documentConsentConfirmed: e.target.checked,
                              })
                            }
                            className="mt-0.5 accent-[#D97706]"
                          />
                          <span>
                            I explicitly consent to referencing the selected document(s) for this booking review only.
                          </span>
                        </label>
                      )}
                    </div>
                  )}

                  <label className="flex items-start gap-2.5 text-xs text-[#0F766E] bg-[#F0FDFA] border border-[#00D6C9]/40 p-3.5 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={passenger.externalSubmissionConfirmed}
                      onChange={(e) =>
                        setPassenger({
                          ...passenger,
                          externalSubmissionConfirmed: e.target.checked,
                        })
                      }
                      className="mt-0.5 accent-[#0D9488]"
                    />
                    <span>
                      I have reviewed the passenger details, travel dates, estimated price ({formatMoney(activeDraft.amountUsd, currency, rates)}), and understand that final confirmation and PNR issuance happen only on the official provider website ({activeDraft.provider}).
                    </span>
                  </label>

                  <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveDraft(null);
                        onClearDraft();
                      }}
                      className="px-4 py-2.5 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#475569] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submittingReview}
                      className="px-6 py-2.5 rounded-xl bg-[#00D6C9] hover:bg-[#19E3D6] disabled:opacity-60 text-[#001B3D] text-sm font-bold cursor-pointer shadow-[0_6px_18px_-4px_rgba(0,214,201,0.5)]"
                    >
                      {submittingReview ? 'Saving Review...' : 'Final Review & Continue'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
