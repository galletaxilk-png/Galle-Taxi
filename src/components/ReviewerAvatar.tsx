/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { getReviewerInitials } from '../lib/googleReviewsData';

interface ReviewerAvatarProps {
  name: string;
  avatarUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-9 h-9 text-xs',
  md: 'w-10 h-10 text-xs',
  lg: 'w-14 h-14 text-base',
};

function isSafeAvatarSrc(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:image/')
  );
}

export const ReviewerAvatar: React.FC<ReviewerAvatarProps> = ({
  name,
  avatarUrl,
  size = 'md',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  const trimmedUrl = (avatarUrl || '').trim();
  const canShowImage = isSafeAvatarSrc(trimmedUrl) && !imgFailed;
  const sizeClass = SIZE_CLASSES[size];

  if (canShowImage) {
    return (
      <div
        className={`${sizeClass} rounded-full overflow-hidden border border-[#F5B91B]/40 bg-[#1B1B1F] shrink-0 shadow-sm`}
      >
        <img
          src={trimmedUrl}
          alt={name || 'Customer avatar'}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} rounded-full bg-[#F5B91B]/15 border border-[#F5B91B]/40 text-[#F5B91B] font-extrabold font-['Outfit'] flex items-center justify-center shrink-0 select-none tracking-tight`}
    >
      {getReviewerInitials(name)}
    </div>
  );
};
