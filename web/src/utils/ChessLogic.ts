
export type PieceType = 'r' | 'n' | 'b' | 'a' | 'k' | 'c' | 'p';
export type Side = 'red' | 'black';

export interface Piece {
  type: PieceType;
  side: Side;
}

export interface Move {
  from: { r: number; c: number };
  to: { r: number; c: number };
  captured?: Piece;
}

export class ChessLogic {
  board: (Piece | null)[][];
  turn: Side;
  history: Move[];
  gameOver: boolean;
  winner: Side | null;

  constructor() {
    this.board = this.createBoard();
    this.turn = 'red';
    this.history = [];
    this.gameOver = false;
    this.winner = null;
    this.reset();
  }

  createBoard(): (Piece | null)[][] {
    return Array(10).fill(null).map(() => Array(9).fill(null));
  }

  reset() {
    this.board = this.createBoard();
    this.turn = 'red';
    this.history = [];
    this.gameOver = false;
    this.winner = null;
    this.setupPieces();
  }

  setupPieces() {
    const layout = [
      ['r', 'n', 'b', 'a', 'k', 'a', 'b', 'n', 'r'],
      [null, null, null, null, null, null, null, null, null],
      [null, 'c', null, null, null, null, null, 'c', null],
      ['p', null, 'p', null, 'p', null, 'p', null, 'p'],
      [null, null, null, null, null, null, null, null, null], // River
      [null, null, null, null, null, null, null, null, null], // River
      ['P', null, 'P', null, 'P', null, 'P', null, 'P'],
      [null, 'C', null, null, null, null, null, 'C', null],
      [null, null, null, null, null, null, null, null, null],
      ['R', 'N', 'B', 'A', 'K', 'A', 'B', 'N', 'R']
    ];

    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        const char = layout[r]?.[c];
        if (char && this.board[r]) {
          this.board[r]![c] = {
            type: char.toLowerCase() as PieceType,
            side: char === char.toUpperCase() ? 'red' : 'black'
          };
        }
      }
    }
  }

  getPiece(r: number, c: number): Piece | null {
    if (r < 0 || r > 9 || c < 0 || c > 8) return null;
    const row = this.board[r];
    return row ? (row[c] || null) : null;
  }

  move(from: { r: number; c: number }, to: { r: number; c: number }): boolean {
    if (this.gameOver) return false;
    
    const piece = this.getPiece(from.r, from.c);
    if (!piece || piece.side !== this.turn) return false;

    if (!this.isValidMove(from, to, piece)) return false;
    
    const target = this.getPiece(to.r, to.c);
    if (target && target.side === piece.side) return false;

    // Execute move
    if (this.board[to.r]) this.board[to.r]![to.c] = piece;
    if (this.board[from.r]) this.board[from.r]![from.c] = null;
    
    this.history.push({ from, to, captured: target || undefined });
    
    // Check for win condition (King captured)
    if (target && target.type === 'k') {
        this.gameOver = true;
        this.winner = this.turn;
    }

    this.turn = this.turn === 'red' ? 'black' : 'red';
    return true;
  }

  inCheck(side: Side): boolean {
    // 1. Find King
    let kingPos: { r: number, c: number } | null = null;
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        const p = this.board[r]?.[c];
        if (p && p.type === 'k' && p.side === side) {
          kingPos = { r, c };
          break;
        }
      }
      if (kingPos) break;
    }
    if (!kingPos) return false;

    // 2. Check if any opponent piece attacks King
    const opponent = side === 'red' ? 'black' : 'red';
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        const p = this.board[r]?.[c];
        if (p && p.side === opponent) {
          if (this.isValidMove({ r, c }, kingPos, p)) {
            return true;
          }
        }
      }
    }
    return false;
  }

  isValidMove(from: { r: number; c: number }, to: { r: number; c: number }, piece: Piece): boolean {
    const dr = to.r - from.r;
    const dc = to.c - from.c;
    const absDr = Math.abs(dr);
    const absDc = Math.abs(dc);

    // Basic bounds check
    if (to.r < 0 || to.r > 9 || to.c < 0 || to.c > 8) return false;
    // Cannot move to same spot
    if (absDr === 0 && absDc === 0) return false;

    switch (piece.type) {
      case 'k': { // King (General)
        // Special case: Flying General (Face to face capture)
        const target = this.getPiece(to.r, to.c);
        if (target && target.type === 'k' && from.c === to.c) {
           // Must be in same column, no pieces in between
           if (this.isPathClear(from, to)) return true;
        }

        // Must stay in Palace (cols 3-5, rows 0-2 or 7-9)
        if (to.c < 3 || to.c > 5) return false;
        if (piece.side === 'black' && to.r > 2) return false;
        if (piece.side === 'red' && to.r < 7) return false;
        // 1 step orthogonal
        return (absDr + absDc === 1);
      }

      case 'a': // Advisor
        // Must stay in Palace
        if (to.c < 3 || to.c > 5) return false;
        if (piece.side === 'black' && to.r > 2) return false;
        if (piece.side === 'red' && to.r < 7) return false;
        // 1 step diagonal
        return (absDr === 1 && absDc === 1);

      case 'b': // Elephant (Xiang)
        // Cannot cross river
        if (piece.side === 'black' && to.r > 4) return false;
        if (piece.side === 'red' && to.r < 5) return false;
        // 2 steps diagonal
        if (absDr !== 2 || absDc !== 2) return false;
        // Check eye block
        if (this.getPiece(from.r + dr/2, from.c + dc/2)) return false;
        return true;

      case 'n': // Horse (Ma)
        // 1 orthogonal + 1 diagonal (Sun jump)
        // Possible moves: (+-2, +-1) or (+-1, +-2)
        if (!((absDr === 2 && absDc === 1) || (absDr === 1 && absDc === 2))) return false;
        // Check leg block
        if (absDr === 2) {
          if (this.getPiece(from.r + dr/2, from.c)) return false;
        } else {
          if (this.getPiece(from.r, from.c + dc/2)) return false;
        }
        return true;

      case 'r': // Rook (Chariot)
        // Orthogonal
        if (dr !== 0 && dc !== 0) return false;
        // Check path
        return this.isPathClear(from, to);

      case 'c': { // Cannon
        // Orthogonal
        if (dr !== 0 && dc !== 0) return false;
        // Check path count
        const count = this.countPathPieces(from, to);
        const target = this.getPiece(to.r, to.c);
        if (!target) {
          // Move: path must be empty
          return count === 0;
        } else {
          // Capture: path must have exactly 1 piece (screen)
          return count === 1;
        }
      }

      case 'p': { // Pawn (Soldier)
        // Move forward 1 step
        // After river, can move side 1 step
        const forward = piece.side === 'red' ? -1 : 1;
        
        // Cannot move backward
        if (piece.side === 'red' && dr > 0) return false;
        if (piece.side === 'black' && dr < 0) return false;

        // Before river: only forward
        const crossedRiver = piece.side === 'red' ? from.r <= 4 : from.r >= 5;
        
        if (!crossedRiver) {
          // Must move forward 1 step, no side
          return dr === forward && dc === 0;
        } else {
          // Can move forward or side 1 step
          return (absDr + absDc === 1) && (dr === forward || dr === 0);
        }
      }
    }
    return false;
  }

  isPathClear(from: { r: number; c: number }, to: { r: number; c: number }): boolean {
    return this.countPathPieces(from, to) === 0;
  }

  countPathPieces(from: { r: number; c: number }, to: { r: number; c: number }): number {
    let count = 0;
    const dr = Math.sign(to.r - from.r);
    const dc = Math.sign(to.c - from.c);
    let r = from.r + dr;
    let c = from.c + dc;

    while (r !== to.r || c !== to.c) {
      if (this.getPiece(r, c)) count++;
      r += dr;
      c += dc;
    }
    return count;
  }

  toFEN(): string {
    let fen = '';
    for (let r = 0; r < 10; r++) {
      let emptyCount = 0;
      for (let c = 0; c < 9; c++) {
        const piece = this.board[r]?.[c];
        if (piece) {
          if (emptyCount > 0) {
            fen += emptyCount;
            emptyCount = 0;
          }
          const char = piece.type;
          fen += piece.side === 'red' ? char.toUpperCase() : char;
        } else {
          emptyCount++;
        }
      }
      if (emptyCount > 0) fen += emptyCount;
      if (r < 9) fen += '/';
    }
    fen += ` ${this.turn === 'red' ? 'w' : 'b'} - - 0 1`;
    return fen;
  }

  fromFEN(fen: string) {
    this.board = this.createBoard();
    const parts = fen.split(' ');
    const rows = parts[0]!.split('/');
    
    for (let r = 0; r < 10; r++) {
      let c = 0;
      if (rows[r]) {
        for (let char of rows[r]!) {
          if (/\d/.test(char)) {
            c += parseInt(char);
          } else {
            const type = char.toLowerCase() as PieceType;
            const side = char === char.toUpperCase() ? 'red' : 'black';
            if (this.board[r]) this.board[r]![c] = { type, side };
            c++;
          }
        }
      }
    }
    this.turn = parts[1] === 'w' ? 'red' : 'black';
    this.history = [];
    this.gameOver = false;
    this.winner = null;
  }

  toUCCI(move: Move): string {
    const fromCol = String.fromCharCode('a'.charCodeAt(0) + move.from.c);
    const fromRow = 9 - move.from.r;
    const toCol = String.fromCharCode('a'.charCodeAt(0) + move.to.c);
    const toRow = 9 - move.to.r;
    return `${fromCol}${fromRow}${toCol}${toRow}`;
  }

  fromUCCI(ucci: string): Move | null {
    if (ucci.length !== 4) return null;
    
    const fromC = ucci.charCodeAt(0) - 'a'.charCodeAt(0);
    const fromR = 9 - parseInt(ucci[1]!);
    const toC = ucci.charCodeAt(2) - 'a'.charCodeAt(0);
    const toR = 9 - parseInt(ucci[3]!);
    
    if (fromC < 0 || fromC > 8 || fromR < 0 || fromR > 9 ||
        toC < 0 || toC > 8 || toR < 0 || toR > 9) return null;
        
    return {
      from: { r: fromR, c: fromC },
      to: { r: toR, c: toC }
    };
  }

  // Chinese Notation Conversion
  // e.g., 炮2平5, 马八进七
  toChineseNotation(move: Move): string {
    const piece = this.getPiece(move.from.r, move.from.c);
    if (!piece) return '';

    const isRed = piece.side === 'red';
    // Column numbering: 
    // Red: right to left 1-9 (col 8 -> 1, col 0 -> 9)
    // Black: right to left 1-9 (col 0 -> 1, col 8 -> 9)
    // Board cols are 0-8 from left to right (from Red's perspective, if Red is bottom)
    // If Red is bottom (standard internal representation):
    // Col 0 is Red's 9, Col 8 is Red's 1.
    // Col 0 is Black's 1, Col 8 is Black's 9.
    
    const getColStr = (c: number, side: Side): string => {
      const num = side === 'red' ? 9 - c : c + 1;
      return (side === 'red' ? ['一', '二', '三', '四', '五', '六', '七', '八', '九'][num - 1] 
                          : num.toString())!;
    };

    // Piece name
    const pieceNames: Record<PieceType, Record<Side, string>> = {
      k: { red: '帅', black: '将' },
      a: { red: '仕', black: '士' },
      b: { red: '相', black: '象' },
      n: { red: '马', black: '马' },
      r: { red: '车', black: '车' },
      c: { red: '炮', black: '炮' },
      p: { red: '兵', black: '卒' },
    };
    const name = pieceNames[piece.type][piece.side];

    // From column
    const fromCol = getColStr(move.from.c, piece.side);

    // Movement direction and To column/distance
    let dir = '';
    let dest = '';

    const dr = move.to.r - move.from.r; // + means down (Red backward, Black forward)
    const dc = move.to.c - move.from.c;

    // Movement types: 
    // 平 (Ping/Traverse): dr = 0
    // 进 (Jin/Advance): Red dr < 0, Black dr > 0
    // 退 (Tui/Retreat): Red dr > 0, Black dr < 0
    
    if (dr === 0) {
      dir = '平';
      dest = getColStr(move.to.c, piece.side);
    } else {
      const isAdvance = isRed ? dr < 0 : dr > 0;
      dir = isAdvance ? '进' : '退';
      
      // For linear pieces (Rook, Cannon, Pawn, King), usually use distance if moving vertically without horizontal change
      // But Pawns/Kings move 1 step usually.
      // Diagonal pieces (Horse, Elephant, Advisor) always land on specific columns.
      
      if (['n', 'b', 'a'].includes(piece.type)) {
        // Diagonal pieces use target column
        dest = getColStr(move.to.c, piece.side);
      } else {
        // Linear pieces (r, c, p, k)
        // If moving vertically (dc === 0), use distance
        // If moving diagonally (not possible for r/c/k/p except p/k technically orthogonal), wait.
        // Pawns/King/Rook/Cannon only move orthogonally.
        // Wait, Pawns/King can move horizontally (Ping).
        // If moving vertically, use distance.
        if (dc === 0) {
           const dist = Math.abs(dr);
           dest = (isRed ? ['一', '二', '三', '四', '五', '六', '七', '八', '九'][dist - 1] 
                        : dist.toString())!;
        } else {
           // This case shouldn't happen for valid moves of r/c/p/k unless strict rules change?
           // Ah, actually standard notation uses target column for everything except vertical moves?
           // Standard:
           // Oblique pieces (Ma, Xiang, Shi): Always use target column.
           // Linear pieces (Ju, Pao, Bing, Jiang): 
           //   - Vertical: Use distance.
           //   - Horizontal: Use target column (handled by Ping).
           dest = getColStr(move.to.c, piece.side); // Fallback
        }
      }
    }
    
    // Check for duplicate pieces on same column (Front/Back)
    // Simplified: Just use standard single piece notation for now.
    // Full notation requires checking if there are 2 of same piece on same column.
    // Let's implement basic "Front/Back" detection later if needed.
    
    return `${name}${fromCol}${dir}${dest}`;
  }
}
