export type LanguageKey = 'cpp' | 'c' | 'zmm' | 'java' | 'python' | 'javascript' | 'rust' | 'go';

interface Language {
  name: string;
  extension: string;
  template: string;
  monacoId?: string; // when Monaco knows it by another name than its key
  judge0Id?: number; // Z-- runs in the browser instead
}

export const LANGUAGES: Record<LanguageKey, Language> = {
  zmm: { name: 'Z--', monacoId: 'z--', extension: 'zmm', template: 'start\n  print("Hello World!")\nend\n' },
  cpp: {
    name: 'C++',
    extension: 'cpp',
    judge0Id: 105,
    template: '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello, World!" << endl;\n    return 0;\n}',
  },
  c: {
    name: 'C',
    extension: 'c',
    judge0Id: 104,
    template: '#include <stdio.h>\n\nint main() {\n    printf("Hello, World!\\n");\n    return 0;\n}',
  },
  java: {
    name: 'Java',
    extension: 'java',
    judge0Id: 91,
    template: 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}',
  },
  python: { name: 'Python', extension: 'py', judge0Id: 109, template: 'print("Hello, World!")' },
  javascript: { name: 'JavaScript', extension: 'js', judge0Id: 102, template: 'console.log("Hello, World!");' },
  rust: { name: 'Rust', extension: 'rs', judge0Id: 108, template: 'fn main() {\n    println!("Hello, World!");\n}' },
  go: {
    name: 'Go',
    extension: 'go',
    judge0Id: 107,
    template: 'package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("Hello, World!")\n}',
  },
};

export const LANGUAGE_KEYS = Object.keys(LANGUAGES) as LanguageKey[];
