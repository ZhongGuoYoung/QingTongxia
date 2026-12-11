import type { IconProps } from './icons/props.ts'

/** Native viewBox of {@link FISH_LOGO_PATH} (width and height in user units). */
export const FISH_LOGO_VIEWBOX = { width: 23.16, height: 17.04 }

/** The fish silhouette path data, exported for consumers that compose their own svg (entrance effects, masks) around the same geometry. */
export const FISH_LOGO_PATH = 'M12 0.6C9.8 0.6 8.5 2.7 8.5 6.3C8.5 9.4 9.7 12.1 12 14.2C14.3 12.1 15.5 9.4 15.5 6.3C15.5 2.7 14.2 0.6 12 0.6ZM10.1 2.4C10.1 1.9 10.5 1.5 11 1.5C11.5 1.5 11.9 1.9 11.9 2.4C11.9 2.9 11.5 3.3 11 3.3C10.5 3.3 10.1 2.9 10.1 2.4ZM12.2 2.4C12.2 1.9 12.6 1.5 13.1 1.5C13.6 1.5 14 1.9 14 2.4C14 2.9 13.6 3.3 13.1 3.3C12.6 3.3 12.2 2.9 12.2 2.4ZM9.5 4.7C9.5 4.2 9.9 3.8 10.4 3.8C10.9 3.8 11.3 4.2 11.3 4.7C11.3 5.2 10.9 5.6 10.4 5.6C9.9 5.6 9.5 5.2 9.5 4.7ZM11.1 4.7C11.1 4.2 11.5 3.8 12 3.8C12.5 3.8 12.9 4.2 12.9 4.7C12.9 5.2 12.5 5.6 12 5.6C11.5 5.6 11.1 5.2 11.1 4.7ZM12.7 4.7C12.7 4.2 13.1 3.8 13.6 3.8C14.1 3.8 14.5 4.2 14.5 4.7C14.5 5.2 14.1 5.6 13.6 5.6C13.1 5.6 12.7 5.2 12.7 4.7ZM9.5 7C9.5 6.5 9.9 6.1 10.4 6.1C10.9 6.1 11.3 6.5 11.3 7C11.3 7.5 10.9 7.9 10.4 7.9C9.9 7.9 9.5 7.5 9.5 7ZM11.1 7C11.1 6.5 11.5 6.1 12 6.1C12.5 6.1 12.9 6.5 12.9 7C12.9 7.5 12.5 7.9 12 7.9C11.5 7.9 11.1 7.5 11.1 7ZM12.7 7C12.7 6.5 13.1 6.1 13.6 6.1C14.1 6.1 14.5 6.5 14.5 7C14.5 7.5 14.1 7.9 13.6 7.9C13.1 7.9 12.7 7.5 12.7 7ZM3.6 6.3C7.1 7.4 9.8 10.4 11.6 17.4C7.4 15.8 4.5 11.8 3.6 6.3ZM20.4 6.3C19.5 11.8 16.6 15.8 12.4 17.4C14.2 10.4 16.9 7.4 20.4 6.3Z'

/**
 * Render the fish logo.
 * @param props.size - width in px (default 24; height keeps the 23.16:17.04 ratio).
 * @param props.className - extra class for layout placement.
 * @returns the logo svg (aria-hidden; pair with the wordmark for accessibility).
 */
export function FishLogo({ size = 24, className }: IconProps) {
  return (
    <svg
      width={size}
      height={(size * FISH_LOGO_VIEWBOX.height) / FISH_LOGO_VIEWBOX.width}
      className={className}
      viewBox={`0 0 ${FISH_LOGO_VIEWBOX.width} ${FISH_LOGO_VIEWBOX.height}`}
      fill="none"
      aria-hidden="true"
    >
      <path d={FISH_LOGO_PATH} fill="currentColor" />
    </svg>
  )
}
