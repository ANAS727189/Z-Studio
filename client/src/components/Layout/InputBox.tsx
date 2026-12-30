import { Card, CardContent, CardHeader } from "../ui/card"

interface InputBoxProps {
  input: string;
  onChange: (value: string) => void;
  canTypeLater: boolean; // the program can also ask while it runs
}

const InputBox = ({ input, onChange, canTypeLater }: InputBoxProps) => (
  <Card className="h-full">
    <CardHeader>
      <h3 className="text-sm font-semibold">Standard Input</h3>
    </CardHeader>
    <CardContent>
      <textarea
        aria-label="Standard Input"
        value={input}
        onChange={(e) => onChange(e.target.value)}
        placeholder={canTypeLater ? 'Enter your input here, or type it when the program asks for it.' : 'Enter your input here...'}
        className="block h-full w-full resize-none rounded-b-2xl px-4 py-3 font-mono text-base text-snow placeholder:text-dim focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-azure sm:text-sm"
      />
    </CardContent>
  </Card>
);

export default InputBox
