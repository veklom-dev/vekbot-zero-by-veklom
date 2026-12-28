/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ts-parser.ts: Dedicated Zero-Dependency Deterministic TypeScript AST Parser
 * High-velocity lexical tokenizer & recursive-descent AST parser for capability contracts.
 */

export type TokenType =
  | 'KEYWORD'
  | 'IDENTIFIER'
  | 'STRING_LITERAL'
  | 'NUMERIC_LITERAL'
  | 'PUNCTUATION'
  | 'OPERATOR'
  | 'EOF';

export interface Token {
  type: TokenType;
  value: string;
  line: number;
  column: number;
}

export class DeterministicTokenizer {
  private static readonly KEYWORDS = new Set([
    'const', 'let', 'var', 'function', 'return', 'if', 'else', 'import',
    'export', 'interface', 'type', 'async', 'await', 'try', 'catch', 'throw'
  ]);

  public static tokenize(source: string): Token[] {
    const tokens: Token[] = [];
    let pos = 0;
    let line = 1;
    let col = 1;

    while (pos < source.length) {
      const char = source[pos];

      // Whitespace and Line Breaks
      if (char === '\n') {
        line++;
        col = 1;
        pos++;
        continue;
      }
      if (/\s/.test(char)) {
        col++;
        pos++;
        continue;
      }

      // String Literals
      if (char === '"' || char === "'" || char === '`') {
        const quote = char;
        const startCol = col;
        let strVal = '';
        pos++;
        col++;
        while (pos < source.length && source[pos] !== quote) {
          if (source[pos] === '\\') {
            pos++;
            col++;
          }
          strVal += source[pos];
          pos++;
          col++;
        }
        pos++; // Skip closing quote
        col++;
        tokens.push({ type: 'STRING_LITERAL', value: strVal, line, column: startCol });
        continue;
      }

      // Numeric Literals
      if (/[0-9]/.test(char)) {
        const startCol = col;
        let numStr = '';
        while (pos < source.length && /[0-9\._xXbB]/.test(source[pos])) {
          numStr += source[pos];
          pos++;
          col++;
        }
        tokens.push({ type: 'NUMERIC_LITERAL', value: numStr, line, column: startCol });
        continue;
      }

      // Identifiers and Keywords
      if (/[a-zA-Z_$]/.test(char)) {
        const startCol = col;
        let ident = '';
        while (pos < source.length && /[a-zA-Z0-9_$]/.test(source[pos])) {
          ident += source[pos];
          pos++;
          col++;
        }
        const tokenType: TokenType = this.KEYWORDS.has(ident) ? 'KEYWORD' : 'IDENTIFIER';
        tokens.push({ type: tokenType, value: ident, line, column: startCol });
        continue;
      }

      // Punctuation and Operators
      if (/[\(\)\{\}\[\];,:\.]/.test(char)) {
        tokens.push({ type: 'PUNCTUATION', value: char, line, column: col });
        pos++;
        col++;
        continue;
      }

      if (/[\+\-\*\/=<>!&\|~^%?]/.test(char)) {
        let op = char;
        pos++;
        col++;
        while (pos < source.length && /[\+\-\*\/=<>!&\|~^%?]/.test(source[pos])) {
          op += source[pos];
          pos++;
          col++;
        }
        tokens.push({ type: 'OPERATOR', value: op, line, column: col });
        continue;
      }

      // Advance past unknown chars
      pos++;
      col++;
    }

    tokens.push({ type: 'EOF', value: '', line, column: col });
    return tokens;
  }
}

export interface TsAstNode {
  kind: 'Program' | 'FunctionDeclaration' | 'CallExpression' | 'ObjectLiteral' | 'Property' | 'Literal' | 'Identifier';
  name?: string;
  callee?: string;
  arguments?: TsAstNode[];
  properties?: Array<{ key: string; value: TsAstNode }>;
  value?: any;
}

export class DeterministicTsParser {
  private tokens: Token[];
  private current: number = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(): Token {
    return this.tokens[this.current] || { type: 'EOF', value: '', line: 0, column: 0 };
  }

  private consume(expectedType?: TokenType, expectedValue?: string): Token {
    const token = this.peek();
    if (expectedType && token.type !== expectedType) {
      throw new Error(`Parse Error: Expected token type ${expectedType}, got ${token.type} at line ${token.line}`);
    }
    if (expectedValue && token.value !== expectedValue) {
      throw new Error(`Parse Error: Expected '${expectedValue}', got '${token.value}' at line ${token.line}`);
    }
    this.current++;
    return token;
  }

  public parse(): TsAstNode {
    const programNode: TsAstNode = { kind: 'Program', arguments: [] };

    while (this.peek().type !== 'EOF') {
      const node = this.parseStatement();
      if (node && programNode.arguments) {
        programNode.arguments.push(node);
      }
    }

    return programNode;
  }

  private parseStatement(): TsAstNode | null {
    const token = this.peek();

    // Function Calls / Expressions
    if (token.type === 'IDENTIFIER') {
      const ident = this.consume('IDENTIFIER');
      if (this.peek().value === '(') {
        this.consume('PUNCTUATION', '(');
        const args: TsAstNode[] = [];
        while (this.peek().value !== ')' && this.peek().type !== 'EOF') {
          args.push(this.parseExpression());
          if (this.peek().value === ',') {
            this.consume('PUNCTUATION', ',');
          }
        }
        this.consume('PUNCTUATION', ')');
        if (this.peek().value === ';') {
          this.consume('PUNCTUATION', ';');
        }
        return { kind: 'CallExpression', callee: ident.value, arguments: args };
      }
    }

    this.current++;
    return null;
  }

  private parseExpression(): TsAstNode {
    const token = this.peek();

    if (token.type === 'STRING_LITERAL') {
      this.consume('STRING_LITERAL');
      return { kind: 'Literal', value: token.value };
    }
    if (token.type === 'NUMERIC_LITERAL') {
      this.consume('NUMERIC_LITERAL');
      return { kind: 'Literal', value: Number(token.value) };
    }
    if (token.type === 'IDENTIFIER') {
      this.consume('IDENTIFIER');
      return { kind: 'Identifier', name: token.value };
    }

    // Object Literal parsing
    if (token.value === '{') {
      this.consume('PUNCTUATION', '{');
      const props: Array<{ key: string; value: TsAstNode }> = [];
      while (this.peek().value !== '}' && this.peek().type !== 'EOF') {
        const keyToken = this.consume('IDENTIFIER');
        this.consume('PUNCTUATION', ':');
        const valNode = this.parseExpression();
        props.push({ key: keyToken.value, value: valNode });
        if (this.peek().value === ',') {
          this.consume('PUNCTUATION', ',');
        }
      }
      this.consume('PUNCTUATION', '}');
      return { kind: 'ObjectLiteral', properties: props };
    }

    this.current++;
    return { kind: 'Literal', value: token.value };
  }
}

export function parseTypeScriptDirective(code: string): { ast: TsAstNode; latencyMs: number } {
  const t0 = performance.now();
  const tokens = DeterministicTokenizer.tokenize(code);
  const parser = new DeterministicTsParser(tokens);
  const ast = parser.parse();
  const latencyMs = performance.now() - t0;
  return { ast, latencyMs };
}
