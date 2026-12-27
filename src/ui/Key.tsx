import { Button, Image } from '@maemo-react/widgets';
import { PLAYER_ICONS } from '../assets/icons.js';

/**
 * A button of Tocata. GTK draws the text of an insensitive button with a
 * white shadow that a style cannot remove, so a disabled Key stays sensitive,
 * has the style of "tocata-off" and does nothing. The new key makes a new
 * button: GTK reads the style of the text inside only once.
 */
export function Key({ children, icon, height = 48, width, disabled = false, onClick }: {
  children?: string;
  /** An icon in place of the text. */
  icon?: keyof typeof PLAYER_ICONS;
  height?: number;
  /** Without a width, the button takes its part of the row. */
  width?: number;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      key={disabled ? 'off' : 'on'}
      name={disabled ? 'tocata-off' : undefined}
      canFocus={!disabled}
      expand={width === undefined}
      fill={width === undefined}
      widthRequest={width}
      heightRequest={height}
      onClick={disabled ? undefined : onClick}
    >
      {icon ? <Image data={PLAYER_ICONS[icon][disabled ? 'off' : 'on']} width={32} height={32} /> : children}
    </Button>
  );
}
