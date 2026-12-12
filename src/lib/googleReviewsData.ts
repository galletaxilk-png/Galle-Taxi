/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleReview } from '../types';

export const GOOGLE_BUSINESS_REVIEWS_URL = 'https://share.google/Vhs1LdYuSoFtk1EXX';

/**
 * Clean initial seed / fallback customer reviews used only when the Firestore
 * `(default)/google_reviews` collection is empty or when explicitly seeded by an admin.
 */
export const DEFAULT_GOOGLE_REVIEWS: readonly GoogleReview[] = [
  {
    id: 'review-oliver-bennett',
    reviewerName: 'Oliver & Sophie Bennett',
    locationOrRoute: 'London, UK · CMB Airport to Galle Fort',
    rating: 5,
    comment:
      'We booked our airport transfer from Colombo to Galle Fort with Galle Taxi. Dinesh our driver was waiting right outside customs with a sign. Smooth 2-hour ride on the highway in a spotless air-conditioned sedan. 10/10 service!',
    avatarUrl: '',
    source: 'Google',
    featured: true,
    published: true,
    order: 1,
    createdAt: '2026-01-14T09:30:00.000Z',
    updatedAt: '2026-01-14T09:30:00.000Z',
  },
  {
    id: 'review-lars-lindqvist',
    reviewerName: 'Lars Lindqvist',
    locationOrRoute: 'Stockholm, Sweden · Galle to Ella',
    rating: 5,
    comment:
      'Traveling as a family of 6 with 8 bags and surfboards, we needed a reliable large van. The Toyota KDH VIP was immense and comfortable. Driver Lasantha drove so safely on the mountain roads to Ella. Highly recommended!',
    avatarUrl: '',
    source: 'Google',
    featured: true,
    published: true,
    order: 2,
    createdAt: '2026-02-02T14:15:00.000Z',
    updatedAt: '2026-02-02T14:15:00.000Z',
  },
  {
    id: 'review-praveen-senanayake',
    reviewerName: 'Praveen Senanayake',
    locationOrRoute: 'Colombo, Sri Lanka · Unawatuna to Mirissa',
    rating: 5,
    comment:
      'Fastest booking response in Sri Lanka. I messaged them on WhatsApp for an urgent sunrise transfer from Unawatuna to Mirissa for whale watching. The car arrived 10 minutes early. Fair and honest pricing.',
    avatarUrl: '',
    source: 'Google',
    featured: true,
    published: true,
    order: 3,
    createdAt: '2026-02-19T06:45:00.000Z',
    updatedAt: '2026-02-19T06:45:00.000Z',
  },
];

export function getDefaultGoogleReviews(): GoogleReview[] {
  return JSON.parse(JSON.stringify(DEFAULT_GOOGLE_REVIEWS));
}

export function sortGoogleReviews(reviews: GoogleReview[]): GoogleReview[] {
  return [...reviews].sort((a, b) => {
    const orderA = typeof a.order === 'number' ? a.order : 9999;
    const orderB = typeof b.order === 'number' ? b.order : 9999;
    if (orderA !== orderB) return orderA - orderB;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });
}

export function getReviewerInitials(name: string): string {
  const cleaned = (name || '').replace(/&/g, ' ').trim();
  if (!cleaned) return 'GT';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
