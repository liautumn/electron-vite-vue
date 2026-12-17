// GlassBadge 的宽度由内容撑开时才能静态显示完整文字；中文按 12px、其余按 7px 估算。
export const badgeWidth = (text: string) =>
  `${Math.round(Array.from(text).reduce((width, char) => width + (/[⺀-鿿]/.test(char) ? 12 : 7), 0) + 12)}px`
