import type { ReactElement, ReactNode } from 'react'
import type { AisleId } from '../aisles'

function Svg({ children, size = 22 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

export const IconIdeas = () => (
  <Svg>
    <path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4z" />
    <path d="M18.5 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
  </Svg>
)
export const IconBook = () => (
  <Svg>
    <path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z" />
    <path d="M5 17a3 3 0 013-3h11" />
  </Svg>
)
export const IconBookmark = () => (
  <Svg>
    <path d="M7 3h10v18l-5-4-5 4z" />
  </Svg>
)
export const IconChart = () => (
  <Svg>
    <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
  </Svg>
)
export const IconPlus = () => (
  <Svg>
    <path d="M12 5v14M5 12h14" />
  </Svg>
)
export const IconGear = () => (
  <Svg>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z" />
  </Svg>
)
export const IconBack = () => (
  <Svg>
    <path d="M15 5l-7 7 7 7" />
  </Svg>
)
export const IconRefresh = () => (
  <Svg size={18}>
    <path d="M20 11a8 8 0 10-2.3 5.7M20 4v7h-7" />
  </Svg>
)
export const IconSearch = () => (
  <Svg size={18}>
    <circle cx="11" cy="11" r="6" />
    <path d="M20 20l-4.2-4.2" />
  </Svg>
)
export const IconTimer = () => (
  <Svg size={16}>
    <circle cx="12" cy="13" r="7" />
    <path d="M12 9v4l2.5 1.5M9 3h6" />
  </Svg>
)
export const IconCheck = () => (
  <Svg size={16}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Svg>
)
export const IconClose = () => (
  <Svg size={18}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
)
export const IconWeekAdd = () => (
  <Svg>
    <path d="M5 6h14v14H5zM5 10.5h14M9 3.5V7M15 3.5V7M12 13v5M9.5 15.5h5" />
  </Svg>
)
export const IconWeekDone = () => (
  <Svg>
    <path d="M5 6h14v14H5zM5 10.5h14M9 3.5V7M15 3.5V7M9 15.3l2.2 2.2 3.8-4" />
  </Svg>
)
export const IconCart = () => (
  <Svg>
    <path d="M3 4h2.5l2.2 10.2a1 1 0 001 .8h8.6a1 1 0 001-.76L20 8H6.3" />
    <circle cx="9.5" cy="19" r="1.3" />
    <circle cx="17" cy="19" r="1.3" />
  </Svg>
)
export const IconMore = () => (
  <Svg>
    <circle cx="12" cy="5.5" r="1.3" />
    <circle cx="12" cy="12" r="1.3" />
    <circle cx="12" cy="18.5" r="1.3" />
  </Svg>
)
export const IconAddCircle = () => (
  <Svg size={26}>
    <circle cx="12" cy="12" r="9.5" />
    <path d="M12 7.5v9M7.5 12h9" />
  </Svg>
)

/** Une icône simple par rayon, pour la pastille de chaque article. */
export const AISLE_ICONS: Record<AisleId, ReactElement> = {
  maison: (
    <Svg>
      <path d="M4 11l8-7 8 7" />
      <path d="M6 10v9.5h12V10" />
      <path d="M10 19.5v-5h4v5" />
    </Svg>
  ),
  bio: (
    <Svg>
      <path d="M5 19c0-8.5 5-13.5 14-14.5 0 9.5-5 14.5-14 14.5z" />
      <path d="M5 19c3-4.2 6.2-7.2 10-9.5" />
    </Svg>
  ),
  legumes: (
    <Svg>
      <circle cx="7.8" cy="16.5" r="3.3" />
      <circle cx="16.5" cy="17" r="3.1" />
      <path d="M7.8 13.2C8.4 9.5 10.4 6.2 13.5 4c.4 3.6 1.6 6.8 3 9.9" />
      <path d="M13.5 4c1.8-.2 3.4.3 4.6 1.4" />
    </Svg>
  ),
  monde: (
    <Svg>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17" />
      <path d="M12 3.5c3.2 3.2 3.2 13.8 0 17M12 3.5c-3.2 3.2-3.2 13.8 0 17" />
    </Svg>
  ),
  boulangerie: (
    <Svg>
      <path d="M4 17v-3c0-3.9 3.6-7 8-7s8 3.1 8 7v3z" />
      <path d="M9 10.5l1.4 3M13.6 10.5l1.4 3" />
    </Svg>
  ),
  viandes: (
    <Svg>
      <circle cx="14.5" cy="9.5" r="5.5" />
      <path d="M10.6 13.4L6.8 17.2" />
      <circle cx="5.4" cy="16.6" r="1.6" />
      <circle cx="7.4" cy="18.7" r="1.6" />
    </Svg>
  ),
  epicerie: (
    <Svg>
      <path d="M8.5 3.5h7v3h-7z" />
      <path d="M7 6.5h10v13.5H7z" />
      <path d="M7 11.5h10M7 15.5h10" />
    </Svg>
  ),
  frais: (
    <Svg>
      <path d="M7.5 9.5l2-5.5h5l2 5.5V20h-9z" />
      <path d="M7.5 9.5h9M10 14h4" />
    </Svg>
  ),
  surgeles: (
    <Svg>
      <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5L4.2 16.5" />
      <path d="M9.5 4.8L12 6.5l2.5-1.7M9.5 19.2l2.5-1.7 2.5 1.7" />
    </Svg>
  ),
}
