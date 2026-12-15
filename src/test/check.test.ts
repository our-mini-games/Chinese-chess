import { Camp } from '../definitions'
import { describe, expect, test } from 'vitest'
import { P, isArrayEqual } from './helper'

import { generateChessPiecesByManual, getAllowPoints, isCheckMate, isKingWillDie, mockMove } from '../helper'
import ChessPiece from '../libs/ChessPiece'
import checkMateManuals from './checkMate.json'
import { ChessManual } from '../types/helper'

// 车:Rooks
// 马:Knights (Mao)
// 象/相:Elephants
// 士/仕:Mandarins
// 将/帅:King /General
// 炮:Cannons (Pao)
// 卒/兵:Pawns

describe('应该可以塞马脚', () => {
  const mandarin1 = new ChessPiece(16)
  const mandarin2 = new ChessPiece(16, 1)
  const king = new ChessPiece(11)
  const knight = new ChessPiece(13)

  const blackKnight = new ChessPiece(23)
  const general = new ChessPiece(21)

  ChessPiece.move(mandarin1, P(4, 1))
  ChessPiece.move(mandarin2, P(6, 1))
  ChessPiece.move(king, P(5, 1))
  ChessPiece.move(knight, P(5, 4))

  ChessPiece.move(blackKnight, P(4, 3))
  ChessPiece.move(general, P(6, 10))

  const chessPieces = [mandarin1, mandarin2, king, knight, blackKnight, general]

  test('allow points', () => {
    isArrayEqual(
      getAllowPoints(knight, chessPieces), // 红马
      [
        P(4, 2)
      ]
    )
  })

  test('movable', () => {
    expect(mockMove(knight, P(4, 2), chessPieces)).toBe('allow')
  })
})

describe('绝杀局', () => {
  checkMateManuals.forEach((manual, index) => {
    test(`${index} 应该绝杀`, () => {
      const newValue = generateChessPiecesByManual(manual as unknown as ChessManual[])

      expect(newValue.currentCamp).toBeTruthy()
      expect(newValue.firstCamp).toBeTruthy()
      expect(Array.isArray(newValue.chessPieces)).toBeTruthy()

      const isGG = isCheckMate(newValue.currentCamp, newValue.chessPieces)

      expect(isGG).toBeTruthy()
    })
  })
})

test.each([11, 21] as const)('兵卒只能向前或横向将军，不能后退攻击 %i', value => {
  const y = value === 11 ? 9 : 2
  const step = value === 11 ? 1 : -1
  const king = ChessPiece.move(new ChessPiece(value), 5, y)
  const pawn = new ChessPiece(value === 11 ? 27 : 17)
  const pieces = [king, pawn]
  ChessPiece.move(pawn, 5, y + step)
  expect(isKingWillDie(king, pieces)).toBe(false)
  ChessPiece.move(pawn, 5, y - step)
  expect(isKingWillDie(king, pieces)).toBe(true)
  ChessPiece.move(pawn, 4, y)
  expect(isKingWillDie(king, pieces)).toBe(true)
})

function piece (value: ChessPiece['value'], x: number, y: number) {
  return ChessPiece.move(new ChessPiece(value), x, y)
}

test('第 26 手：红马将军时黑车不能走车七进三反将', () => {
  const rook = piece(22, 7, 7)
  const general = piece(21, 5, 1)
  const pieces = [
    general, piece(25, 3, 1), piece(26, 4, 1), piece(26, 6, 1), piece(25, 7, 1),
    piece(23, 8, 1), piece(22, 9, 1), piece(13, 7, 2), piece(23, 3, 3),
    ...[1, 3, 5, 7, 9].map(x => piece(27, x, 4)), piece(24, 5, 5),
    piece(17, 3, 6), piece(17, 9, 6), piece(17, 1, 7), rook,
    piece(14, 2, 8), piece(15, 5, 8), piece(14, 8, 8), piece(12, 9, 8),
    piece(12, 4, 9), piece(16, 5, 9), piece(15, 3, 10), piece(16, 4, 10), piece(11, 5, 10)
  ]
  expect(isKingWillDie(general, pieces)).toBe(true)
  expect(mockMove(rook, P(7, 10), pieces)).toBe('not-allow')
  expect(getAllowPoints(rook, pieces)).toEqual([])
  expect(getAllowPoints(general, pieces)).toContainEqual(P(5, 2))
  expect(isCheckMate(Camp.RED, pieces)).toBe(false)
})

test.each([Camp.RED, Camp.BLACK])('%s 方被将时，反将也必须先解除威胁', camp => {
  const red = camp === Camp.RED
  const y = red ? 10 : 1
  const enemyY = 11 - y
  const king = piece(red ? 11 : 21, 5, y)
  const enemy = piece(red ? 21 : 11, 4, enemyY)
  const rook = piece(red ? 12 : 22, 9, 5)
  const threats = [
    [piece(red ? 23 : 13, 7, red ? 9 : 2)],
    [piece(red ? 23 : 13, 6, red ? 8 : 3)],
    [piece(red ? 22 : 12, 5, 6)],
    [piece(red ? 24 : 14, 5, 6), piece(red ? 15 : 25, 5, red ? 8 : 3)],
    [piece(red ? 27 : 17, 6, y)]
  ]
  for (const threat of threats) {
    const pieces = [king, enemy, rook, ...threat]
    expect(isKingWillDie(king, pieces)).toBe(true)
    expect(mockMove(rook, P(9, enemyY), pieces)).toBe('not-allow')
  }
})

test('黑车塞马腿同时将军是合法应将', () => {
  const rook = piece(22, 1, 3)
  const pieces = [piece(21, 5, 2), piece(11, 6, 10), piece(13, 7, 3), rook]
  expect(mockMove(rook, P(6, 3), pieces)).toBe('check')
  expect(getAllowPoints(rook, pieces)).toContainEqual(P(6, 3))
})

test('黑马反将时不能造成将帅照面', () => {
  const knight = piece(23, 5, 8)
  const pieces = [piece(21, 5, 1), piece(11, 5, 10), knight]
  expect(mockMove(knight, P(7, 9), pieces)).toBe('not-allow')
  expect(mockMove(knight, P(7, 9), [...pieces, piece(27, 5, 4)])).toBe('check')
})
