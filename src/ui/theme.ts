// The look of Tocata: night blue, cream and orange, the colors of its icon.
// It is a gtkrc text, the style language of GTK 2. engine "" turns off the
// image engine of the Maemo themes, and a thickness of 0 removes the 3D edges.
// Each style repeats it, because a style does not copy it from its parent. The
// menu does not: it keeps the white images of the Maemo theme, with dark text.
//
// Buttons have no hover color: on a touch screen the pointer stays where the
// finger was. The banner is white, like the frame that the window manager draws
// around it. The Hildon classes are named, because the Maemo themes have rules
// for them.
const NIGHT = '#141b29';
const PANEL = '#1c2638';
const KEY = '#2a3850';
const KEY_LIT = '#364866';
/** The lines between the rows of a list. */
export const LINE = '#46587a';
const CREAM = '#f3e9d2';
const FADED = '#7f8aa0';
const ORANGE = '#e8823a';

export const THEME = `
style "tocata" {
  engine "" { }
  bg_pixmap[NORMAL] = "<none>"
  bg_pixmap[ACTIVE] = "<none>"
  bg_pixmap[PRELIGHT] = "<none>"
  bg_pixmap[SELECTED] = "<none>"
  bg_pixmap[INSENSITIVE] = "<none>"
  bg[NORMAL] = "${NIGHT}"
  bg[ACTIVE] = "${KEY}"
  bg[PRELIGHT] = "${KEY_LIT}"
  bg[SELECTED] = "${ORANGE}"
  bg[INSENSITIVE] = "${NIGHT}"
  fg[NORMAL] = "${CREAM}"
  fg[ACTIVE] = "${CREAM}"
  fg[PRELIGHT] = "${CREAM}"
  fg[SELECTED] = "${NIGHT}"
  fg[INSENSITIVE] = "${FADED}"
  base[NORMAL] = "${PANEL}"
  base[ACTIVE] = "${KEY_LIT}"
  base[PRELIGHT] = "${PANEL}"
  base[SELECTED] = "${ORANGE}"
  base[INSENSITIVE] = "${NIGHT}"
  text[NORMAL] = "${CREAM}"
  text[ACTIVE] = "${CREAM}"
  text[PRELIGHT] = "${CREAM}"
  text[SELECTED] = "${NIGHT}"
  text[INSENSITIVE] = "${FADED}"
  xthickness = 0
  ythickness = 0
  GtkWidget::focus-line-width = 0
}

style "tocata-button" = "tocata" {
  engine "" { }
  bg[NORMAL] = "${KEY}"
  bg[ACTIVE] = "${ORANGE}"
  bg[PRELIGHT] = "${KEY}"
  bg[INSENSITIVE] = "${PANEL}"
  fg[ACTIVE] = "${NIGHT}"
  GtkButton::child-displacement-x = 0
  GtkButton::child-displacement-y = 0
}

style "tocata-entry" = "tocata" {
  engine "" { }
  GtkEntry::inner-border = { 10, 10, 4, 4 }
}

style "tocata-off" = "tocata" {
  engine "" { }
  bg[NORMAL] = "${PANEL}"
  bg[ACTIVE] = "${PANEL}"
  bg[PRELIGHT] = "${PANEL}"
  fg[NORMAL] = "${FADED}"
  fg[ACTIVE] = "${FADED}"
  fg[PRELIGHT] = "${FADED}"
}

style "tocata-on" = "tocata" {
  engine "" { }
  bg[NORMAL] = "${ORANGE}"
  bg[ACTIVE] = "${ORANGE}"
  bg[PRELIGHT] = "${ORANGE}"
  fg[NORMAL] = "${NIGHT}"
  fg[ACTIVE] = "${NIGHT}"
  fg[PRELIGHT] = "${NIGHT}"
}

style "tocata-list" = "tocata" {
  engine "" { }
  base[NORMAL] = "${NIGHT}"
  base[ACTIVE] = "${ORANGE}"
  text[ACTIVE] = "${NIGHT}"
  GtkTreeView::vertical-separator = 10
  GtkTreeView::horizontal-separator = 12
}

style "tocata-range" = "tocata" {
  engine "" { }
  GtkRange::slider-width = 30
  GtkRange::trough-border = 0
  GtkScale::slider-length = 44
  bg[NORMAL] = "${ORANGE}"
  bg[PRELIGHT] = "${ORANGE}"
  bg[ACTIVE] = "${KEY}"
  bg[INSENSITIVE] = "${KEY}"
}

style "tocata-scrollbar" = "tocata" {
  engine "" { }
  GtkRange::slider-width = 24
  GtkRange::trough-border = 0
  GtkRange::stepper-size = 0
  bg[NORMAL] = "${KEY_LIT}"
  bg[ACTIVE] = "${PANEL}"
}

style "tocata-banner" = "tocata" {
  engine "" { }
  bg[NORMAL] = "#ffffff"
  fg[NORMAL] = "${NIGHT}"
}

style "tocata-menu" = "tocata" {
  fg[NORMAL] = "${NIGHT}"
  fg[PRELIGHT] = "${NIGHT}"
  fg[SELECTED] = "${NIGHT}"
}

class "GtkWidget" style "tocata"
class "HildonWindow" style "tocata"
widget_class "*HildonBanner*" style "tocata-banner"
widget_class "*GtkMenu*" style "tocata-menu"
class "GtkButton" style "tocata-button"
widget_class "*GtkButton*" style "tocata-button"
widget "*tocata-off*" style "tocata-off"
widget "*tocata-on*" style "tocata-on"
class "GtkTreeView" style "tocata-list"
class "GtkEntry" style "tocata-entry"
class "GtkScale" style "tocata-range"
class "GtkScrollbar" style "tocata-scrollbar"
`;
