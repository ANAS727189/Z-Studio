import {Token, TokenType} from "./token.js";

const UNCLOSED_STRING = 'This string is never closed. Add " at the end';

// Characters people type out of habit from other languages.
const CHARACTER_HINTS = {
    "'": 'Strings use double quotes',
    '`': 'Strings use double quotes',
    '\u201c': 'Strings use straight quotes, like "this"',
    '\u201d': 'Strings use straight quotes, like "this"',
    '#': 'Comments start with //',
};

class Lexer {

    constructor(source){
        this.source = source;
        this.currChar = '';
        this.currPos = -1;
        this.line = 1;
        this.column = 0;
        this.errors = [];
        this.diagnostics = []; // the same errors as { line, column, message }
        this.errorLines = new Set();
        this.nextChar();
    }

    nextChar(){
        // A newline belongs to the line it ends, so count it only once we move past it.
        if (this.currPos >= 0 && this.source[this.currPos] === '\n') {
            this.line++;
            this.column = 0;
        }
        this.currPos += 1;
        if(this.currPos >= (this.source).length) {
            this.currChar = '\0';
        }else {
            this.currChar = this.source[this.currPos];
            this.column++;
        }
    }

    peek(){
        if(this.currPos + 1 >= (this.source).length) {
            return '\0';
        }
        return this.source[this.currPos + 1];
    }

    skipWhitespace() {
        while (this.currChar === ' ' || this.currChar === '\r' || this.currChar === '\t') {
            this.nextChar();
        }
    }

    reportError(message, line, column) {
        if (this.errorLines.has(line)) return; // later errors on a line are usually fallout from the first
        this.errorLines.add(line);
        this.errors.push(`Lexing error at line ${line}, column ${column}: ${message}`);
        this.diagnostics.push({ line, column, message });
    }



    skipComments() {
        if (this.currChar === '/' && this.peek() === '/') {
        while (this.currChar !== '\n' && this.currChar !== '\0') {
            this.nextChar();
        }
        return true;
    } 
        else if (this.currChar === '/' && this.peek() === '*') {
            let tempPos = this.currPos + 2;
            let foundClosing = false;
            while (tempPos < this.source.length - 1) {
                if (this.source[tempPos] === '*' && this.source[tempPos + 1] === '/') {
                    foundClosing = true;
                    break;
                }
                tempPos++;
            }

            if (!foundClosing) {
                this.reportError('This comment is never closed. Add */ at the end', this.line, this.column);
                while (this.currChar !== '\0') this.nextChar();
                return false;
            }

            this.nextChar();
            this.nextChar();

            while (!(this.currChar === '*' && this.peek() === '/')) {
                if (this.currChar === '\0') return false;
                this.nextChar();
            }
            this.nextChar();
            this.nextChar();
            return true;
    }
        return false;
    }

    
    skipAllWhiteSpacesandComments() {
        while (true) {
            this.skipWhitespace();
            if (!this.skipComments()) break;
        }
    }

    getToken() {
        const token = this.readToken();
        // The lexer now sits just past the token. At the end of the file there is no next
        // character, so the column still points at the last one.
        token.endLine = this.line;
        token.endColumn = this.currPos >= this.source.length ? this.column + 1 : this.column;
        return token;
    }

    readToken() {
        this.skipAllWhiteSpacesandComments();

        const start_line = this.line;
        const start_column = this.column;
        let token;
         if (this.currChar === '\n' || this.currChar === ';') {
            token = new Token(this.currChar, TokenType.NEWLINE, start_line, start_column);
            this.nextChar();
            return token;
        }
         if (this.currChar === '\0') {
            token = new Token('', TokenType.EOF, start_line, start_column);
            return token;
        }
        
    if (this.currChar === '+') {
        if (this.peek() === '+') {
            this.nextChar();
            token = new Token('++', TokenType.PLUSPLUS, start_line, start_column);
        } else if (this.peek() === '=') {
            this.nextChar();
            token = new Token('+=', TokenType.PLUSEQ, start_line, start_column);
        } else {
            token = new Token(this.currChar, TokenType.PLUS, start_line, start_column);
        }
        } else if (this.currChar === '-') {
        if (this.peek() === '-') {
            this.nextChar();
            token = new Token('--', TokenType.MINUSMINUS, start_line, start_column);
        } else if (this.peek() === '=') {
            this.nextChar();
            token = new Token('-=', TokenType.MINUSEQ, start_line, start_column);
        } else {
            token = new Token(this.currChar, TokenType.MINUS, start_line, start_column);
        }
        } else if (this.currChar === '*') {
            if (this.peek() === '=') {
                this.nextChar();
                token = new Token('*=', TokenType.ASTERISKEQ, start_line, start_column);
            } else {
                token = new Token(this.currChar, TokenType.ASTERISK, start_line, start_column);
            }
        } 
        else if (this.currChar === '/') {
            if (this.peek() === '=') {
                this.nextChar();
                token = new Token('/=', TokenType.SLASHEQ, start_line, start_column);
            } else {
                token = new Token(this.currChar, TokenType.SLASH, start_line, start_column);
            }
        } else if (this.currChar === '=') {
        if (this.peek() === '=') {
            this.nextChar();
            token = new Token('==', TokenType.EQEQ, start_line, start_column);
        } else {
            token = new Token(this.currChar, TokenType.EQ, start_line, start_column);
        }
        } else if (this.currChar === '!') {
        if (this.peek() === '=') {
            this.nextChar();
            token = new Token('!=', TokenType.NOTEQ, start_line, start_column);
        } else {
            token = new Token('!', TokenType.NOT, start_line, start_column);
        }
        } else if (this.currChar === '<') {
        if (this.peek() === '=') {
            this.nextChar();
            token = new Token('<=', TokenType.LTEQ, start_line, start_column);
        } else {
            token = new Token(this.currChar, TokenType.LT, start_line, start_column);
        }
        } else if (this.currChar === '>') {
        if (this.peek() === '=') {
            this.nextChar();
            token = new Token('>=', TokenType.GTEQ, start_line, start_column);
        } else {
            token = new Token(this.currChar, TokenType.GT, start_line, start_column);
        }
        }
        
        else if (this.currChar === '&') {
            if (this.peek() === '&') {
                this.nextChar();
                token = new Token('&&', TokenType.AND, start_line, start_column);
            } else {
                token = new Token('&', TokenType.BITAND, start_line, start_column);
            }
        }
        else if (this.currChar === '%') {
            if (this.peek() === '=') {
                this.nextChar();
                token = new Token('%=', TokenType.MODEQ, start_line, start_column);
            } else {
                token = new Token('%', TokenType.MOD, start_line, start_column);
            }
        }
        else if (this.currChar === '^') {
            token = new Token('^', TokenType.BITXOR, start_line, start_column);
        }
        else if (this.currChar === '|') {
            if (this.peek() === '|') {
                this.nextChar();
                token = new Token('||', TokenType.OR, start_line, start_column);
            } else {
                token = new Token('|', TokenType.BITOR, start_line, start_column);
            }
        }
        else if (this.currChar === '{') {
        token = new Token(this.currChar, TokenType.LBRACE, start_line, start_column);
        } else if (this.currChar === '}') {
        token = new Token(this.currChar, TokenType.RBRACE, start_line, start_column);
        } else if (this.currChar === '(') {
        token = new Token(this.currChar, TokenType.LPAREN, start_line, start_column);
        } else if (this.currChar === ')') {
        token = new Token(this.currChar, TokenType.RPAREN, start_line, start_column);
        } else if (this.currChar === '[') {
        token = new Token(this.currChar, TokenType.LBRACKET, start_line, start_column);
        } else if (this.currChar === ']') {
        token = new Token(this.currChar, TokenType.RBRACKET, start_line, start_column);
        } else if (this.currChar === ',') {
        token = new Token(this.currChar, TokenType.COMMA, start_line, start_column);
        } else if (this.currChar === '\n') {
        token = new Token(this.currChar, TokenType.NEWLINE, start_line, start_column);
        } else if (this.currChar === '\0') {
        token = new Token('', TokenType.EOF, this.line - 1, this.column);
        } else if (this.currChar === '"') {
            this.nextChar();
            const startPos = this.currPos;
            while (this.currChar !== '"') {
                if (this.currChar === '\r' || this.currChar === '\n' || this.currChar === '\t') {
                this.reportError(
                    this.currChar === '\t' ? "Strings can't contain tabs. Use spaces" : UNCLOSED_STRING,
                    start_line, start_column
                );
                token = new Token('Illegal string', TokenType.ERROR, this.line, this.column);
                this.nextChar();
                return token;
                }
                if (this.currChar === '\0') {
                this.reportError(UNCLOSED_STRING, start_line, start_column);
                token = new Token('Unterminated string', TokenType.ERROR, start_line, start_column);
                return token;
                }
                this.nextChar();
            }
            const tokText = this.source.slice(startPos, this.currPos);
            token = new Token(tokText, TokenType.STRING, start_line, start_column);
        } else if (this.currChar === '0' && /[xob]/i.test(this.peek())) {
        const baseChar = this.peek().toLowerCase();
        const startPos = this.currPos;

        this.nextChar(); 
        this.nextChar();

        let validDigits;
        if (baseChar === 'x') validDigits = /[0-9a-fA-F]/;
        else if (baseChar === 'b') validDigits = /[01]/;
        else if (baseChar === 'o') validDigits = /[0-7]/;

        if (!validDigits.test(this.currChar)) {
            const wanted = { x: 'a hex digit', b: '0 or 1', o: 'a digit from 0 to 7' }[baseChar];
            this.reportError(`Expected ${wanted} after 0${baseChar}`, start_line, start_column);
            token = new Token('Invalid number', TokenType.ERROR, start_line, start_column);
            return token;
        }

        while (validDigits.test(this.currChar)) {
            this.nextChar();
        }

    const tokText = this.source.slice(startPos, this.currPos);
    token = new Token(tokText, TokenType.NUMBER, start_line, start_column);
    return token;
    } else if(/\d/.test(this.currChar)) {
        // Base 10 number
        let startPos = this.currPos;
        while (/\d/.test(this.peek())) this.nextChar();
        if (this.peek() === '.') {
            this.nextChar();
            if (!/\d/.test(this.peek())) {
                this.reportError('Expected a digit after the decimal point', start_line, start_column);
                token = new Token('Invalid number', TokenType.ERROR, this.line, this.column);
                this.nextChar();
                return token;
            }
            while (/\d/.test(this.peek())) this.nextChar();
        }
        const tokText = this.source.slice(startPos, this.currPos + 1);
        token = new Token(tokText, TokenType.NUMBER, start_line, start_column);
        this.nextChar();
        return token;
    }
        else if (/[a-zA-Z_]/.test(this.currChar)) {
            const startPos = this.currPos;
            while (/[a-zA-Z0-9_]/.test(this.peek())) this.nextChar();
            this.nextChar(); 

            const tokText = this.source.slice(startPos, this.currPos);
            const lowerTok = tokText.toLowerCase();
            
            if (lowerTok === "true" || lowerTok === "false") {
                token = new Token(lowerTok, TokenType.BOOLEAN, start_line, start_column);
            } else {
                const keyword = Token.checkIfKeyword(tokText);
                token = new Token(tokText, keyword || TokenType.IDENT, start_line, start_column);
            }
            return token;
        } 
        else {
            const char = String.fromCodePoint(this.source.codePointAt(this.currPos));
            const hint = CHARACTER_HINTS[char] ? `. ${CHARACTER_HINTS[char]}` : '';
            this.reportError(`Unexpected character ${char}${hint}`, start_line, start_column);
            token = new Token('Unknown token', TokenType.ERROR, start_line, start_column);
            this.nextChar();
            return token;
        }

        this.nextChar();
        return token;
    }
    }

export default Lexer;
