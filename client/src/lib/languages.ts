export type LanguageKey = 'cpp' | 'c' | 'zmm' | 'java' | 'python' | 'javascript' | 'rust' | 'go';

interface Language {
  extension: string;
  template: string;
  judge0Id?: number; // Z-- runs on our own compiler instead
}

export const LANGUAGES: Record<LanguageKey, Language> = {
  zmm: { extension: 'zmm', template: 'start\n  print("Hello World!")\nend\n' },
  cpp: {
    extension: 'cpp',
    judge0Id: 105,
    template: '#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello, World!" << endl;\n    return 0;\n}',
  },
  c: {
    extension: 'c',
    judge0Id: 104,
    template: '#include <stdio.h>\n\nint main() {\n    printf("Hello, World!\\n");\n    return 0;\n}',
  },
  java: {
    extension: 'java',
    judge0Id: 91,
    template: 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}',
  },
  python: { extension: 'py', judge0Id: 109, template: 'print("Hello, World!")' },
  javascript: { extension: 'js', judge0Id: 102, template: 'console.log("Hello, World!");' },
  rust: { extension: 'rs', judge0Id: 108, template: 'fn main() {\n    println!("Hello, World!");\n}' },
  go: {
    extension: 'go',
    judge0Id: 107,
    template: 'package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("Hello, World!")\n}',
  },
};
