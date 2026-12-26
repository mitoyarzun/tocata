import { Button } from '@maemo-react/widgets';

/**
 * A button of Tocata. GTK draws the text of an insensitive button with a
 * white shadow that a style cannot remove, so a disabled Key stays sensitive,
 * has the style of "tocata-off" and does nothing. The new key makes a new
 * button: GTK reads the style of the text inside only once.
 */
export function Key({ children, height = 48, width, disabled = false, onClick }: {
  children: string;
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
      {children}
    </Button>
  );
}
