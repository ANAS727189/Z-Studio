import React from 'react'
import { Card, CardContent, CardHeader } from "../ui/card"
import { Terminal} from "lucide-react"

interface InputBoxProps {
  input: string;
  onChange: (value: string) => void;
  canTypeLater: boolean; // the program can also ask while it runs
}

const InputBox: React.FC<InputBoxProps> = ({ input, onChange, canTypeLater }) => {
  return (
    <Card className="h-full bg-[#0a0a0f] border-[#1a1a24] shadow-2xl">
      <CardHeader className="bg-[#0f0f17] border-b border-[#1a1a24] pb-2 sm:pb-3">
        <div className="flex items-center mt-2 sm:mt-4 gap-x-2">
          <Terminal className="w-4 h-4 text-green-400" />
          <h3 className="text-sm font-semibold text-gray-100">Standard Input</h3>
        </div>
      </CardHeader>
      <CardContent className="p-0 h-full">
        <textarea
          aria-label="Standard Input"
          value={input}
          onChange={(e) => onChange(e.target.value)}
          placeholder={canTypeLater ? 'Enter your input here, or type it when the program asks for it.' : 'Enter your input here...'}
          className="w-full h-full p-3 sm:p-4 bg-transparent border-none outline-none resize-none font-mono text-xs sm:text-sm text-gray-100 placeholder-gray-500 focus:placeholder-gray-400 transition-colors duration-200"
          style={{ 
            minHeight: '150px',
            fontFamily: 'Fira Code, Monaco, Consolas, monospace'
          }}
        />
      </CardContent>
    </Card>
  );
};

export default InputBox