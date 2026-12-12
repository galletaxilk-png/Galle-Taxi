/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Star,
  Plus,
  Edit3,
  Trash2,
  Eye,
  EyeOff,
  Sparkles,
  ExternalLink,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  ArrowUp,
  ArrowDown,
  Save,
  Database,
  Link as LinkIcon,
  MessageSquareQuote,
} from 'lucide-react';
import { useApp } from '../../lib/store';
import { GoogleReview } from '../../types';
import { GOOGLE_BUSINESS_REVIEWS_URL } from '../../lib/googleReviewsData';
import { ReviewerAvatar } from '../../components/ReviewerAvatar';

interface ReviewFormState {
  reviewerName: string;
  locationOrRoute: string;
  rating: number;
  comment: string;
  avatarUrl: string;
  source: string;
  featured: boolean;
  published: boolean;
  order: number;
}

const EMPTY_FORM: ReviewFormState = {
  reviewerName: '',
  locationOrRoute: '',
  rating: 5,
  comment: '',
  avatarUrl: '',
  source: 'Google',
  featured: true,
  published: true,
  order: 1,
};

export const AdminGoogleReviews: React.FC = () => {
  const {
    googleReviews,
    isGoogleReviewsDefaultFallback,
    addGoogleReview,
    updateGoogleReview,
    deleteGoogleReview,
    reorderGoogleReviews,
    seedDefaultGoogleReviews,
    isFirebaseActive,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'published' | 'hidden' | 'featured'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ReviewFormState>(EMPTY_FORM);

  const [isSaving, setIsSaving] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [busyReviewId, setBusyReviewId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showNotice = (type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  };

  const formatFirestoreError = (err: any, fallback: string) => {
    const code = err?.code || '';
    if (code === 'permission-denied') {
      return 'Firestore permission denied. Sign in with your verified Google Admin account and ensure firestore.rules for google_reviews is deployed to your (default) database.';
    }
    return err?.message || fallback;
  };

  const stats = useMemo(() => {
    const total = googleReviews.length;
    const published = googleReviews.filter((r) => r.published).length;
    const featured = googleReviews.filter((r) => r.featured && r.published).length;
    const avg =
      total > 0
        ? (googleReviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0) / total).toFixed(1)
        : '5.0';
    return { total, published, featured, avg };
  }, [googleReviews]);

  const filteredReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return googleReviews.filter((r) => {
      if (filterMode === 'published' && !r.published) return false;
      if (filterMode === 'hidden' && r.published) return false;
      if (filterMode === 'featured' && !r.featured) return false;
      if (!q) return true;
      return (
        r.reviewerName.toLowerCase().includes(q) ||
        (r.locationOrRoute || '').toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q) ||
        (r.source || '').toLowerCase().includes(q)
      );
    });
  }, [googleReviews, searchQuery, filterMode]);

  const openAddModal = () => {
    const nextOrder =
      googleReviews.reduce((max, r) => Math.max(max, typeof r.order === 'number' ? r.order : 0), 0) + 1;
    setEditingId(null);
    setForm({ ...EMPTY_FORM, order: nextOrder });
    setModalOpen(true);
  };

  const openEditModal = (review: GoogleReview) => {
    setEditingId(review.id);
    setForm({
      reviewerName: review.reviewerName || '',
      locationOrRoute: review.locationOrRoute || '',
      rating: review.rating || 5,
      comment: review.comment || '',
      avatarUrl: review.avatarUrl || '',
      source: review.source || 'Google',
      featured: Boolean(review.featured),
      published: review.published !== false,
      order: typeof review.order === 'number' ? review.order : 1,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.reviewerName.trim()) {
      showNotice('error', 'Please enter the customer name.');
      return;
    }
    if (!form.comment.trim()) {
      showNotice('error', 'Please enter the review comment.');
      return;
    }

    setIsSaving(true);
    try {
      if (editingId) {
        await updateGoogleReview(editingId, {
          reviewerName: form.reviewerName.trim(),
          locationOrRoute: form.locationOrRoute.trim(),
          rating: form.rating,
          comment: form.comment.trim(),
          avatarUrl: form.avatarUrl.trim(),
          source: form.source.trim() || 'Google',
          featured: form.featured,
          published: form.published,
          order: Number(form.order) || 1,
        });
        showNotice('success', `Updated review by "${form.reviewerName.trim()}" and saved to Firestore (default).`);
      } else {
        await addGoogleReview({
          reviewerName: form.reviewerName.trim(),
          locationOrRoute: form.locationOrRoute.trim(),
          rating: form.rating,
          comment: form.comment.trim(),
          avatarUrl: form.avatarUrl.trim(),
          source: form.source.trim() || 'Google',
          featured: form.featured,
          published: form.published,
          order: Number(form.order) || googleReviews.length + 1,
        });
        showNotice('success', `Added new review by "${form.reviewerName.trim()}" to Firestore (default)/google_reviews.`);
      }
      setModalOpen(false);
    } catch (err: any) {
      console.error('[AdminGoogleReviews] Save error:', err);
      showNotice('error', formatFirestoreError(err, 'Failed to save review to Firestore.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleField = async (review: GoogleReview, field: 'published' | 'featured') => {
    setBusyReviewId(review.id);
    try {
      const nextVal = !review[field];
      await updateGoogleReview(review.id, { [field]: nextVal });
      showNotice(
        'success',
        `${review.reviewerName}: ${
          field === 'published'
            ? nextVal
              ? 'Published on website'
              : 'Hidden from public website'
            : nextVal
            ? 'Marked as Featured'
            : 'Removed from Featured'
        }.`
      );
    } catch (err: any) {
      console.error('[AdminGoogleReviews] Toggle error:', err);
      showNotice('error', formatFirestoreError(err, 'Failed to update review visibility.'));
    } finally {
      setBusyReviewId(null);
    }
  };

  const handleMove = async (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= googleReviews.length) return;
    const nextOrder = [...googleReviews];
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(targetIdx, 0, moved);

    setBusyReviewId(moved.id);
    try {
      await reorderGoogleReviews(nextOrder.map((r) => r.id));
      showNotice('success', `Updated display order for "${moved.reviewerName}".`);
    } catch (err: any) {
      console.error('[AdminGoogleReviews] Reorder error:', err);
      showNotice('error', formatFirestoreError(err, 'Failed to save review order.'));
    } finally {
      setBusyReviewId(null);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setBusyReviewId(id);
    try {
      const target = googleReviews.find((r) => r.id === id);
      await deleteGoogleReview(id);
      setConfirmDeleteId(null);
      showNotice('success', `Deleted review${target ? ` by "${target.reviewerName}"` : ''} from Firestore.`);
    } catch (err: any) {
      console.error('[AdminGoogleReviews] Delete error:', err);
      showNotice('error', formatFirestoreError(err, 'Failed to delete review.'));
    } finally {
      setBusyReviewId(null);
    }
  };

  const handleSeedInitial = async () => {
    setIsSeeding(true);
    try {
      const count = await seedDefaultGoogleReviews();
      if (count > 0) {
        showNotice(
          'success',
          `Seeded ${count} initial review${count === 1 ? '' : 's'} into Firestore (default)/google_reviews without overwriting existing edits.`
        );
      } else {
        showNotice('success', 'All initial default reviews already exist in Firestore (default)/google_reviews.');
      }
    } catch (err: any) {
      console.error('[AdminGoogleReviews] Seed error:', err);
      showNotice('error', formatFirestoreError(err, 'Failed to seed initial reviews.'));
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#27272A]">
        <div>
          <div className="flex items-center gap-2">
            <Star className="w-6 h-6 text-[#F5B91B] fill-[#F5B91B]" />
            <h1 className="text-2xl font-extrabold text-white font-['Outfit']">
              Google Reviews CMS
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
            Manage verified customer reviews stored in Cloud Firestore <code className="font-mono text-[#F5B91B]">(default)/google_reviews</code>. Published reviews display live on the homepage testimonials section.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={GOOGLE_BUSINESS_REVIEWS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl bg-[#1F1F24] hover:bg-[#2A2A30] text-slate-200 hover:text-white border border-[#27272A] text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#F5B91B]" />
            <span>Google Profile</span>
          </a>
          <button
            type="button"
            disabled={isSeeding}
            onClick={handleSeedInitial}
            className="px-3.5 py-2 rounded-xl bg-[#141416] hover:bg-[#1E1E22] text-slate-300 hover:text-[#F5B91B] border border-[#27272A] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
            title="Seed missing initial default reviews without overwriting existing admin edits"
          >
            {isSeeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5 text-[#F5B91B]" />}
            <span>{isSeeding ? 'Seeding...' : 'Seed Initial Reviews'}</span>
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="px-4 py-2 rounded-xl bg-[#F5B91B] hover:bg-[#E5A812] text-black text-xs font-extrabold flex items-center gap-1.5 transition-colors shadow-md shadow-[#F5B91B]/15 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Review</span>
          </button>
        </div>
      </div>

      {/* Fallback Notice when Firestore google_reviews collection is currently empty */}
      {isFirebaseActive && isGoogleReviewsDefaultFallback && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-200">
          <div className="flex items-start gap-2.5">
            <Database className="w-4 h-4 text-[#F5B91B] shrink-0 mt-0.5" />
            <span>
              Your Firestore <code className="font-mono text-[#F5B91B]">(default)/google_reviews</code> collection is currently empty, so the homepage is showing built-in fallback testimonials. Click <strong>Seed Initial Reviews</strong> or <strong>Add Review</strong> to save live reviews to Firestore.
            </span>
          </div>
          <button
            type="button"
            disabled={isSeeding}
            onClick={handleSeedInitial}
            className="px-3 py-1.5 rounded-lg bg-[#F5B91B] hover:bg-[#E5A812] text-black text-xs font-extrabold shrink-0 cursor-pointer disabled:opacity-60"
          >
            {isSeeding ? 'Seeding...' : 'Seed to Firestore'}
          </button>
        </div>
      )}

      {/* Status Notice */}
      {notice && (
        <div
          className={`p-3.5 rounded-xl flex items-center justify-between gap-3 text-xs font-semibold animate-in fade-in ${
            notice.type === 'error'
              ? 'bg-red-500/10 border border-red-500/30 text-red-400'
              : 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#141416] border border-[#27272A] rounded-2xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Total Reviews</div>
          <div className="text-2xl font-extrabold text-white font-['Outfit'] mt-1">{stats.total}</div>
        </div>
        <div className="bg-[#141416] border border-[#27272A] rounded-2xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Published Live</div>
          <div className="text-2xl font-extrabold text-emerald-400 font-['Outfit'] mt-1">{stats.published}</div>
        </div>
        <div className="bg-[#141416] border border-[#27272A] rounded-2xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Featured on Home</div>
          <div className="text-2xl font-extrabold text-[#F5B91B] font-['Outfit'] mt-1">{stats.featured}</div>
        </div>
        <div className="bg-[#141416] border border-[#27272A] rounded-2xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Average Rating</div>
          <div className="text-2xl font-extrabold text-white font-['Outfit'] mt-1 flex items-center gap-1.5">
            <span>{stats.avg}</span>
            <Star className="w-5 h-5 text-[#F5B91B] fill-[#F5B91B]" />
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#141416] border border-[#27272A] self-start">
          {(
            [
              { id: 'all', label: `All (${googleReviews.length})` },
              { id: 'published', label: 'Published' },
              { id: 'featured', label: 'Featured' },
              { id: 'hidden', label: 'Hidden' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                filterMode === tab.id
                  ? 'bg-[#F5B91B] text-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by reviewer, route, or comment..."
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-[#141416] border border-[#27272A] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#F5B91B]"
          />
        </div>
      </div>

      {/* Reviews List */}
      {filteredReviews.length === 0 ? (
        <div className="bg-[#141416] border border-[#27272A] rounded-2xl p-10 text-center space-y-3">
          <MessageSquareQuote className="w-10 h-10 text-slate-600 mx-auto" />
          <div className="text-base font-bold text-white font-['Outfit']">No matching reviews found</div>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Add your first verified Google customer review or clear your active search filters.
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="mt-2 px-4 py-2 rounded-xl bg-[#F5B91B] hover:bg-[#E5A812] text-black text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add First Review</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredReviews.map((review) => {
            const globalIndex = googleReviews.findIndex((r) => r.id === review.id);
            const isBusy = busyReviewId === review.id;
            const canReorder = filterMode === 'all' && !searchQuery.trim();

            return (
              <div
                key={review.id}
                className={`bg-[#141416] border rounded-2xl p-5 transition-all ${
                  review.published ? 'border-[#27272A] hover:border-[#F5B91B]/40' : 'border-[#27272A]/60 opacity-75'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  {/* Left: Avatar + Review Content */}
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <ReviewerAvatar name={review.reviewerName} avatarUrl={review.avatarUrl} size="md" />
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-white font-['Outfit']">{review.reviewerName}</h3>
                        {review.locationOrRoute && (
                          <span className="text-xs text-slate-400">· {review.locationOrRoute}</span>
                        )}
                        <span className="px-2 py-0.5 rounded bg-[#0B0B0D] border border-[#27272A] text-[10px] font-semibold text-slate-300">
                          {review.source || 'Google'}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#0B0B0D] border border-[#27272A] text-[10px] font-mono text-slate-400">
                          #{review.order}
                        </span>
                        {review.published ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-[10px] font-bold text-emerald-400">
                            Published
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-400">
                            Hidden
                          </span>
                        )}
                        {review.featured && (
                          <span className="px-2 py-0.5 rounded bg-[#F5B91B]/15 border border-[#F5B91B]/30 text-[10px] font-bold text-[#F5B91B] flex items-center gap-1">
                            <Sparkles className="w-2.5 h-2.5" />
                            <span>Featured</span>
                          </span>
                        )}
                      </div>

                      {/* Star Rating */}
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`w-3.5 h-3.5 ${
                              n <= review.rating ? 'text-[#F5B91B] fill-[#F5B91B]' : 'text-slate-600'
                            }`}
                          />
                        ))}
                        <span className="text-[11px] font-mono text-slate-400 ml-1">{review.rating}.0</span>
                      </div>

                      {/* Comment */}
                      <p className="text-xs text-slate-300 leading-relaxed italic">
                        "{review.comment}"
                      </p>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {canReorder && (
                      <div className="flex items-center gap-1 mr-1">
                        <button
                          type="button"
                          disabled={isBusy || globalIndex <= 0}
                          onClick={() => handleMove(globalIndex, 'up')}
                          className="p-2 rounded-lg bg-[#0B0B0D] hover:bg-[#1F1F24] text-slate-400 hover:text-white border border-[#27272A] disabled:opacity-30 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isBusy || globalIndex >= googleReviews.length - 1}
                          onClick={() => handleMove(globalIndex, 'down')}
                          className="p-2 rounded-lg bg-[#0B0B0D] hover:bg-[#1F1F24] text-slate-400 hover:text-white border border-[#27272A] disabled:opacity-30 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleField(review, 'featured')}
                      className={`px-2.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 ${
                        review.featured
                          ? 'bg-[#F5B91B]/15 border-[#F5B91B]/40 text-[#F5B91B]'
                          : 'bg-[#0B0B0D] border-[#27272A] text-slate-400 hover:text-white'
                      }`}
                      title="Toggle Featured"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{review.featured ? 'Featured' : 'Feature'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleField(review, 'published')}
                      className={`px-2.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 ${
                        review.published
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                          : 'bg-[#0B0B0D] border-[#27272A] text-slate-400 hover:text-white'
                      }`}
                      title={review.published ? 'Hide from public site' : 'Publish to public site'}
                    >
                      {review.published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span className="hidden sm:inline">{review.published ? 'Live' : 'Hidden'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openEditModal(review)}
                      className="px-3 py-2 rounded-lg bg-[#F5B91B] hover:bg-[#E5A812] text-black text-xs font-extrabold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    {confirmDeleteId === review.id ? (
                      <div className="flex items-center gap-1 bg-red-500/10 border border-red-500/30 rounded-lg px-2 py-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleConfirmDelete(review.id)}
                          className="text-[11px] font-bold text-red-400 hover:text-red-300 px-1.5 py-0.5 cursor-pointer"
                        >
                          {isBusy ? 'Deleting...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-[11px] text-slate-400 hover:text-white px-1 py-0.5 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(review.id)}
                        className="p-2 rounded-lg bg-[#0B0B0D] hover:bg-red-500/15 text-slate-400 hover:text-red-400 border border-[#27272A] hover:border-red-500/30 transition-colors cursor-pointer disabled:opacity-50"
                        title="Delete review"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-[#141416] border border-[#27272A] rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-[#27272A] flex items-center justify-between bg-[#111114]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#F5B91B]/15 border border-[#F5B91B]/30 flex items-center justify-center text-[#F5B91B]">
                  <Star className="w-4 h-4 fill-[#F5B91B]" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white font-['Outfit']">
                    {editingId ? 'Edit Google Review' : 'Add New Google Review'}
                  </h2>
                  <p className="text-[11px] text-slate-400 font-mono">
                    Firestore (default)/google_reviews
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-lg bg-[#1F1F24] hover:bg-[#2A2A30] text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
              {/* Live Avatar & Card Header Preview */}
              <div className="p-4 rounded-xl bg-[#0B0B0D] border border-[#27272A] flex items-center gap-4">
                <ReviewerAvatar
                  name={form.reviewerName || 'GT'}
                  avatarUrl={form.avatarUrl}
                  size="lg"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-xs font-bold text-[#F5B91B] uppercase tracking-wider">
                    Live Profile Preview
                  </div>
                  <div className="text-sm font-bold text-white truncate">
                    {form.reviewerName.trim() || 'Customer Name'}
                  </div>
                  <div className="text-xs text-slate-400 truncate">
                    {form.locationOrRoute.trim() || 'Optional location or route (e.g., London, UK)'}
                  </div>
                  <div className="flex items-center gap-0.5 pt-0.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-3.5 h-3.5 ${
                          n <= form.rating ? 'text-[#F5B91B] fill-[#F5B91B]' : 'text-slate-600'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Reviewer Name + Location/Route */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                    Reviewer Name <span className="text-[#F5B91B]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={form.reviewerName}
                    onChange={(e) => setForm({ ...form, reviewerName: e.target.value })}
                    placeholder="e.g. Oliver & Sophie Bennett"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B0D] border border-[#27272A] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#F5B91B]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                    Location or Route <span className="text-slate-500 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={150}
                    value={form.locationOrRoute}
                    onChange={(e) => setForm({ ...form, locationOrRoute: e.target.value })}
                    placeholder="e.g. London, UK or CMB Airport to Galle"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B0D] border border-[#27272A] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#F5B91B]"
                  />
                </div>
              </div>

              {/* Rating + Source + Order */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                    Star Rating
                  </label>
                  <div className="flex items-center gap-1.5 h-[40px] px-3 rounded-xl bg-[#0B0B0D] border border-[#27272A]">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setForm({ ...form, rating: star })}
                        className="p-0.5 cursor-pointer hover:scale-110 transition-transform"
                        aria-label={`Set rating to ${star} stars`}
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= form.rating
                              ? 'text-[#F5B91B] fill-[#F5B91B]'
                              : 'text-slate-600 hover:text-slate-400'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="ml-auto text-xs font-mono text-slate-300">{form.rating}/5</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                    Source
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={form.source}
                    onChange={(e) => setForm({ ...form, source: e.target.value })}
                    placeholder="Google"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B0D] border border-[#27272A] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#F5B91B]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                    Display Order
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={form.order}
                    onChange={(e) => setForm({ ...form, order: Math.max(1, Number(e.target.value) || 1) })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B0D] border border-[#27272A] text-xs text-white focus:outline-none focus:border-[#F5B91B]"
                  />
                </div>
              </div>

              {/* Optional Avatar URL */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                  Customer Profile Image URL <span className="text-slate-500 font-normal">(Optional)</span>
                </label>
                <div className="relative flex gap-2">
                  <div className="relative flex-1">
                    <LinkIcon className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      maxLength={1000}
                      value={form.avatarUrl}
                      onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })}
                      placeholder="https://lh3.googleusercontent.com/... (leave blank for gold initials badge)"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#0B0B0D] border border-[#27272A] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#F5B91B]"
                    />
                  </div>
                  {form.avatarUrl && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, avatarUrl: '' })}
                      className="px-3 py-2 rounded-xl bg-[#1F1F24] hover:bg-[#2A2A30] text-slate-300 text-xs font-semibold border border-[#27272A] cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  If left empty or if the image fails to load, the review card safely falls back to a dark/gold initials avatar badge.
                </p>
              </div>

              {/* Review Comment */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-300">
                  Review Comment <span className="text-[#F5B91B]">*</span>
                </label>
                <textarea
                  required
                  rows={4}
                  maxLength={2000}
                  value={form.comment}
                  onChange={(e) => setForm({ ...form, comment: e.target.value })}
                  placeholder="Paste the verified customer review text here..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B0D] border border-[#27272A] text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#F5B91B] leading-relaxed"
                />
              </div>

              {/* Visibility Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#0B0B0D] border border-[#27272A] cursor-pointer">
                  <div>
                    <div className="text-xs font-bold text-white">Published</div>
                    <div className="text-[11px] text-slate-400">Show this review on the public website</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.published}
                    onChange={(e) => setForm({ ...form, published: e.target.checked })}
                    className="w-4 h-4 accent-[#F5B91B] cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#0B0B0D] border border-[#27272A] cursor-pointer">
                  <div>
                    <div className="text-xs font-bold text-white">Featured</div>
                    <div className="text-[11px] text-slate-400">Prioritize in the homepage testimonials grid</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                    className="w-4 h-4 accent-[#F5B91B] cursor-pointer"
                  />
                </label>
              </div>

              {/* Footer Actions */}
              <div className="pt-3 border-t border-[#27272A] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#1F1F24] hover:bg-[#2A2A30] text-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 rounded-xl bg-[#F5B91B] hover:bg-[#E5A812] text-black text-xs font-extrabold flex items-center gap-1.5 shadow-md cursor-pointer disabled:opacity-60"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>{isSaving ? 'Saving to Firestore...' : editingId ? 'Save Changes' : 'Save Review'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
