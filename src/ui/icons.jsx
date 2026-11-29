// Набор SVG-иконок в стиле Lucide (тонкие линии), чтобы не тянуть лишние пакеты.
import React from 'react'

const base = (size = 20, stroke = 1.8) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: stroke,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
})

function make(paths) {
  return function Icon({ size, stroke, style, ...rest }) {
    return (
      <svg {...base(size, stroke)} style={style} aria-hidden="true" {...rest}>
        {paths}
      </svg>
    )
  }
}

export const HomeIcon = make(<><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M9 21v-6h6v6" /></>)
export const CompassIcon = make(<><circle cx="12" cy="12" r="9" /><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z" /></>)
export const LayersIcon = make(<><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 13 9 5 9-5" /></>)
export const MountainIcon = make(<><path d="m3 19 6.5-11L13 14l2.5-4L21 19Z" /></>)
export const CodeIcon = make(<><path d="m8 7-5 5 5 5" /><path d="m16 7 5 5-5 5" /></>)
export const PlanetIcon = make(<><circle cx="12" cy="12" r="6" /><path d="M4.5 8.5c-1.4 2.6 1.7 6 6.8 8s9.1 1.8 10-.6c.5-1.3-.2-2.9-1.8-4.4" /><path d="M19.5 15.5c1.4-2.6-1.7-6-6.8-8S3.6 5.7 2.7 8.1" /></>)
export const BoxIcon = make(<><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9Z" /><path d="M12 12 4 7.5" /><path d="M12 12v9" /><path d="m12 12 8-4.5" /></>)
export const PlusIcon = make(<><path d="M12 5v14" /><path d="M5 12h14" /></>)
export const HashIcon = make(<><path d="M9 4 7.5 20" /><path d="M16.5 4 15 20" /><path d="M4.5 9h16" /><path d="M3.5 15h16" /></>)
export const VolumeIcon = make(<><path d="M11 5 6.5 9H3v6h3.5L11 19Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 6a9 9 0 0 1 0 12" /></>)
export const MicIcon = make(<><rect x="9" y="2.5" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0" /><path d="M12 17.5V21" /></>)
export const MicOffIcon = make(<><path d="m3 3 18 18" /><path d="M9 5.2A3 3 0 0 1 15 6v5" /><path d="M5.5 11a6.5 6.5 0 0 0 9.8 5.6" /><path d="M18.5 11v.5" /><path d="M12 17.5V21" /></>)
export const HeadphonesIcon = make(<><path d="M4 15v-3a8 8 0 0 1 16 0v3" /><rect x="2.5" y="14" width="4.5" height="6.5" rx="2" /><rect x="17" y="14" width="4.5" height="6.5" rx="2" /></>)
export const SettingsIcon = make(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></>)
export const SearchIcon = make(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>)
export const SendIcon = make(<><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>)
export const BellIcon = make(<><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M10.3 21a2 2 0 0 0 3.4 0" /></>)
export const UsersIcon = make(<><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.9" /><path d="M16 3.1a4 4 0 0 1 0 7.8" /></>)
export const CrownIcon = make(<><path d="m3 7 4.5 4L12 4l4.5 7L21 7l-1.5 11h-15Z" /></>)
export const ShieldIcon = make(<><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /><path d="m9 12 2 2 4-4" /></>)
export const SparkleIcon = make(<><path d="M12 3v4" /><path d="M12 17v4" /><path d="M3 12h4" /><path d="M17 12h4" /><path d="m6 6 2.5 2.5" /><path d="M15.5 15.5 18 18" /><path d="m18 6-2.5 2.5" /><path d="M8.5 15.5 6 18" /></>)
export const ChevronDownIcon = make(<><path d="m6 9 6 6 6-6" /></>)
export const ChevronRightIcon = make(<><path d="m9 6 6 6-6 6" /></>)
export const GiftIcon = make(<><path d="M20 12v9H4v-9" /><path d="M2 7h20v5H2Z" /><path d="M12 21V7" /><path d="M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7Z" /><path d="M12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7Z" /></>)
export const StickerIcon = make(<><path d="M14 3H7a4 4 0 0 0-4 4v10a4 4 0 0 0 4 4h10a4 4 0 0 0 4-4v-7Z" /><path d="M14 3v7h7" /><path d="M9 13h.01" /><path d="M15 13h.01" /><path d="M9.5 17a4 4 0 0 0 5 0" /></>)
export const SmileIcon = make(<><circle cx="12" cy="12" r="9" /><path d="M8 14.5a5 5 0 0 0 8 0" /><path d="M9 9h.01" /><path d="M15 9h.01" /></>)
export const GamepadIcon = make(<><path d="M6 11h4" /><path d="M8 9v4" /><path d="M15 12h.01" /><path d="M18 10h.01" /><path d="M17.3 6H6.7a4 4 0 0 0-4 3.7L2 16a3 3 0 0 0 5.1 2.2L9 16h6l1.9 2.2A3 3 0 0 0 22 16l-.7-6.3A4 4 0 0 0 17.3 6Z" /></>)
export const MessageIcon = make(<><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" /></>)
export const LogoutIcon = make(<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></>)
export const LinkIcon = make(<><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" /><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" /></>)
export const CopyIcon = make(<><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>)
export const CheckIcon = make(<><path d="m20 6-11 11-5-5" /></>)
export const TrashIcon = make(<><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="m5 6 1 15h12l1-15" /><path d="M10 11v6" /><path d="M14 11v6" /></>)
export const PinIcon = make(<><path d="M12 17v5" /><path d="M9 3h6l-1 6 3 3v2H7v-2l3-3Z" /></>)
export const BookIcon = make(<><path d="M4 19.5V5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h14" /></>)
export const WifiIcon = make(<><path d="M12 20h.01" /><path d="M5 12.5a10 10 0 0 1 14 0" /><path d="M2 9a15 15 0 0 1 20 0" /><path d="M8.5 16a5.5 5.5 0 0 1 7 0" /></>)
export const WifiOffIcon = make(<><path d="m2 2 20 20" /><path d="M8.5 16a5.5 5.5 0 0 1 7 0" /><path d="M5 12.5a10 10 0 0 1 5-2.6" /><path d="M14 9.9a10 10 0 0 1 5 2.6" /><path d="M2 9a15 15 0 0 1 6-3.7" /><path d="M16 5.3A15 15 0 0 1 22 9" /></>)
export const InfoIcon = make(<><circle cx="12" cy="12" r="9" /><path d="M12 8h.01" /><path d="M11 12h1v5h1" /></>)
export const UpIcon = make(<><path d="m18 15-6-6-6 6" /></>)
export const MoonIcon = make(<><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" /></>)
export const DoorIcon = make(<><path d="M13 4H6v16h7" /><path d="M13 12h9" /><path d="m18 8 4 4-4 4" /></>)
export const ScreenIcon = make(<><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8" /><path d="M12 17v4" /></>)
export const BellOffIcon = make(<><path d="m2 2 20 20" /><path d="M18 8a6 6 0 0 0-9.3-5" /><path d="M6 9v2c0 7-3 9-3 9h13" /><path d="M10.3 21a2 2 0 0 0 3.4 0" /></>)
export const FlameIcon = make(<><path d="M12 22c4 0 7-2.7 7-6.5 0-4.5-4.5-6.5-4-11.5-2.5 1-4 3.5-4 6 0 0-2-1-2-3-2 2-4 4.5-4 8.5C5 19.3 8 22 12 22Z" /></>)
