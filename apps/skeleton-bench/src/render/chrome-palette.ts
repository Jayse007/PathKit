// Colours of the page chrome (panels, text, buttons). The chrome is the same indigo palette in both Looks.
// index.html holds the same values as CSS variables; test/palette-contrast.test.ts checks they match.
// App code, no PathKit, no three.

export const CHROME_PALETTE = {
  /** Page background, and the fill of the Look switch. */
  bg: '#0e1120',
  /** Side panels and the Control_Bar. */
  panel: '#151a2d',
  /** Background of an opened Part's details, and of the hovered Look switch. */
  panelOpen: '#1b2136',
  /** Fill of buttons, cards and Part buttons. */
  control: '#232a44',
  /** Background of a hovered button. */
  hover: '#2c3558',
  /** Dividers. */
  line: '#303958',
  /** Border of every control (a control boundary). */
  controlBorder: '#5f6c98',
  /** Main text. */
  text: '#eceffa',
  /** Secondary text and labels. */
  muted: '#a8b2d0',
  /** Active controls only: the active Look segment, the enabled Play button, the slider thumb and filled track. */
  accent: '#5cc8f0',
  /** Text and icon on the accent fill. */
  onAccent: '#04202e',
  /** The thing the User picked only: selected card border, opened Part button border and its panel's left border. */
  pick: '#ff8a1f',
  /** The border of the control message only. */
  warning: '#f4b53c',
  /** Keyboard focus ring. */
  focusRing: '#eceffa',
} as const;
