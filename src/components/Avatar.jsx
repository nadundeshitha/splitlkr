import React from 'react';

export default function Avatar({ name = '?', color = 'bg-teal-600', size = 'md' }) {
  const initials = name
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const sizeClass =
    size === 'xs'
      ? 'w-6 h-6 text-[10px]'
      : size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
      ? 'w-11 h-11 text-sm'
      : 'w-9 h-9 text-xs';

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full font-bold text-white shrink-0 select-none ${color} ${sizeClass}`}
      title={name}
    >
      {initials || '?'}
    </span>
  );
}
