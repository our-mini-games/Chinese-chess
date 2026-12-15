import { expect, test, vi } from 'vitest'
import { Camp, GameStatus } from '../definitions'
import ChessPiece from '../libs/ChessPiece'
import { createServer } from '../server'
import { P } from './helper'

const player = (id: number, firstCamp = Camp.RED) => ({ id, firstCamp, isReady: true })

const setup = (firstCamp = Camp.RED) => {
  const server = createServer()
  const red = player(1, firstCamp)
  const black = player(2, firstCamp)
  server.join(red)
  server.join(black)
  const advance = (camp: Camp) => {
    const isRed = camp === Camp.RED
    const user = isRed ? red : black
    expect(server.moveOrSelect(user, P(1, isRed ? 7 : 4))).toBe(true)
    expect(server.moveOrSelect(user, P(1, isRed ? 6 : 5))).toBe(true)
  }
  return { server, red, black, advance }
}

test('只允许在对局中选子和落子', () => {
  const { server, red, black } = setup()
  server.pauseOrPlay(false)
  expect(server.context.status).toBe(GameStatus.Init)
  expect(server.moveOrSelect(red, P(1, 7))).toBe(false)
  server.start()
  expect(server.moveOrSelect(red, P(1, 7))).toBe(true)
  server.pauseOrPlay()
  expect(server.moveOrSelect(red, P(1, 6))).toBe(false)
  expect(server.context.manual).toHaveLength(0)
  server.pauseOrPlay(false)
  expect(server.moveOrSelect(red, P(1, 6))).toBe(true)
  server.giveUp(red)
  server.pauseOrPlay(false)
  expect(server.context.status).toBe(GameStatus.Finished)
  expect(server.moveOrSelect(black, P(1, 4))).toBe(false)
})

test('重复开局不能抢回先手，非玩家离开不影响对局', () => {
  const { server, advance } = setup()
  server.start()
  advance(Camp.RED)
  expect(server.start()).toBe(false)
  server.leave(player(3))
  expect(server.context.currentCamp).toBe(Camp.BLACK)
  expect(server.context.manual).toHaveLength(1)
  expect(server.context.status).toBe(GameStatus.Playing)
})

test('同一 ID 不能占两个席位，红方补位保留黑方', () => {
  const server = createServer()
  const red = player(1)
  server.join(red)
  expect(server.join(player(1))).toBe(false)
  expect(server.join(player(2))).toBe(true)
  server.leave(red)
  expect(server.join(player(3))).toBe(true)
  expect(server.context.players).toEqual({ red: player(3), black: player(2) })
})

test.each([Camp.RED, Camp.BLACK])('%s 先手，悔棋保留先手和正确轮次', first => {
  const { server, advance } = setup(first)
  const second = first === Camp.RED ? Camp.BLACK : Camp.RED
  server.start()
  advance(first)
  server.undo(second)
  expect(server.context.manual).toHaveLength(1)
  advance(second)
  server.undo(second)
  expect(server.context.currentCamp).toBe(second)
  advance(second)
  server.undo(first)
  expect(server.context.manual).toHaveLength(0)
  expect(server.context.firstCamp).toBe(first)
  expect(server.context.currentCamp).toBe(first)
  advance(first)
})

test('吃子绝杀后立即结束并通知双方', () => {
  const { server, red } = setup()
  server.start()
  const over = vi.fn()
  server.on('game:over', over)
  server.context.chessPieces = [
    new ChessPiece(11), new ChessPiece(21),
    ChessPiece.move(new ChessPiece(12), 5, 5),
    ChessPiece.move(new ChessPiece(22), 5, 2),
    ChessPiece.move(new ChessPiece(17), 4, 2),
    ChessPiece.move(new ChessPiece(17), 6, 2)
  ]
  server.moveOrSelect(red, P(5, 5))
  expect(server.moveOrSelect(red, P(5, 2))).toBe(true)
  expect(server.context.status).toBe(GameStatus.Finished)
  expect(server.context.chessPieces).toHaveLength(5)
  expect(over).toHaveBeenCalledOnce()
})

test('重置通知已有订阅者并保留后续通知', () => {
  const { server } = setup()
  const change = vi.fn()
  server.on('context:change', change)
  server.reset()
  expect(change).toHaveBeenCalledWith({ context: server.context })
  server.join(player(3))
  expect(change).toHaveBeenCalledTimes(2)
})
