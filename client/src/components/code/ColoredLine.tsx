import { colorLine } from '../../lib/outputColors';

export type GeneratedLanguage = Parameters<typeof colorLine>[0];

const ColoredLine = ({ language, text }: { language: GeneratedLanguage; text: string }) =>
  colorLine(language, text).map(([color, part], i) => <span key={i} className={color}>{part}</span>);

export default ColoredLine;
