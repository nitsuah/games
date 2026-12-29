import React, { useEffect, useRef, useState, useCallback } from 'react';
import styled from 'styled-components';
import HighScoreManager from '@/lib/shared/scoring/HighScoreManager';
import { SimpleSoundSystem } from '@/lib/shared/audio/SimpleSoundSystem';
import keyboardManager from '@/lib/shared/input/KeyboardManager';
import { GameControls } from '../../_components/shared/GameControls';
import { VirtualJoystick } from '../../_components/shared/gamepad/VirtualJoystick';

const GameContainer = styled.div`
    position: relative;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #000;
    border: 4px solid #333;
    margin: 0 auto;
    overflow: hidden;
    box-sizing: border-box;

    @media (max-width: 600px) {
        border-width: 2px;
    }
`;

const Canvas = styled.canvas`
    display: block;
    width: 100%;
    height: 100%;
    background: #000;
    box-shadow: 0 0 24px #000a;
    border-radius: 12px;
`;

const UIOverlay = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  padding: 20px;
  display: flex;
  justify-content: space-between;
  color: #fff;
  font-family: 'Courier New', monospace;
  font-size: 20px;
  pointer-events: none;
  box-sizing: border-box;
  @media (max-width: 600px) {
    font-size: 14px;
    padding: 10px;
  }
`;

const GameOverScreen = styled.div`
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: rgba(0, 0, 0, 0.9);
  padding: 40px;
  border: 2px solid #fff;
  text-align: center;
  color: #fff;
  font-family: 'Courier New', monospace;
`;

const Button = styled.button`
  background: #fff;
  color: #000;
  border: none;
  padding: 10px 20px;
  font-size: 18px;
  cursor: pointer;
  margin-top: 20px;
  font-family: 'Courier New', monospace;

  &:hover {
    background: #ccc;
  }
`;

// A new snake waits this long before it first moves, so there is time to see the board and steer.
const START_HOLD_MS = 1000;

interface Point {
    x: number;
    y: number;
}

export const SnakeGame = () => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [score, setScore] = useState(0);
    const [highScore, setHighScore] = useState(0);
    const [gameOver, setGameOver] = useState(false);
    const [isPaused, setIsPaused] = useState(false);

    const gameState = useRef({
        snake: [{ x: 10, y: 10 }] as Point[],
        food: { x: 15, y: 15 } as Point,
        direction: { x: 1, y: 0 } as Point,
        nextDirection: { x: 1, y: 0 } as Point,
        gridSize: 20,
        cols: 40,
        rows: 40,
        speed: 100,
        lastUpdate: 0,
        highScoreManager: new HighScoreManager('snake'),
        soundSystem: new SimpleSoundSystem(),
        isRunning: false,
        hasMoved: false,
    });

    const loopRef = useRef<number | undefined>(undefined); // loopRef now stores the animation frame ID

    const draw = useCallback((ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
        const state = gameState.current;

        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Draw snake
        for (let i = 0; i < state.snake.length; i++) {
            ctx.fillStyle = i === 0 ? 'green' : 'lime';
            ctx.fillRect(state.snake[i].x * state.gridSize, state.snake[i].y * state.gridSize, state.gridSize - 1, state.gridSize - 1);
        }

        // Show where the walls are.
        ctx.strokeStyle = '#555';
        ctx.strokeRect(0.5, 0.5, state.cols * state.gridSize - 1, state.rows * state.gridSize - 1);

        // Draw food
        ctx.fillStyle = 'red';
        ctx.fillRect(state.food.x * state.gridSize, state.food.y * state.gridSize, state.gridSize - 1, state.gridSize - 1);
    }, []);

    // Near the left wall, so even a 16-column phone board has room ahead.
    const placeSnake = useCallback(() => {
        const state = gameState.current;
        state.snake = [{ x: Math.min(10, Math.floor(state.cols / 4)), y: Math.min(10, state.rows - 1) }];
    }, []);

    // Game loop function defined here to be available to callbacks
    const gameLoop = useCallback((timestamp: number) => {
        const state = gameState.current;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');

        if (!canvas || !ctx) return; // Ensure canvas and context exist

        if (!state.isRunning || isPaused || gameOver) { // Check isPaused and gameOver here
            loopRef.current = requestAnimationFrame(gameLoop); // Keep requesting until not paused/running
            return;
        }

        if (timestamp - state.lastUpdate < state.speed) {
            loopRef.current = requestAnimationFrame(gameLoop);
            return;
        }

        state.lastUpdate = timestamp;
        state.hasMoved = true;
        state.direction = state.nextDirection;

        // Move snake
        const head = { x: state.snake[0].x + state.direction.x, y: state.snake[0].y + state.direction.y };

        // Boundary collision
        if (head.x < 0 || head.x >= state.cols || head.y < 0 || head.y >= state.rows) {
            setGameOver(true);
            state.isRunning = false;
            state.soundSystem.gameOver();
            return;
        }

        // Self-collision
        for (let i = 0; i < state.snake.length; i++) {
            if (head.x === state.snake[i].x && head.y === state.snake[i].y) {
                setGameOver(true);
                state.isRunning = false;
                state.soundSystem.gameOver();
                return;
            }
        }

        // Food collision
        if (head.x === state.food.x && head.y === state.food.y) {
            setScore(prev => {
                const newScore = prev + 1;
                if (newScore > state.highScoreManager.getHighScore()) {
                    state.highScoreManager.saveHighScore(newScore);
                    setHighScore(newScore);
                }
                return newScore;
            });
            state.soundSystem.powerUp(); // Use powerUp for score sound
            // Generate new food
            state.food = {
                x: Math.floor(Math.random() * state.cols),
                y: Math.floor(Math.random() * state.rows),
            };
        } else {
            // Remove tail if no food eaten
            state.snake.pop();
        }

        state.snake.unshift(head);

        draw(ctx, canvas);

        loopRef.current = requestAnimationFrame(gameLoop);
    }, [isPaused, gameOver, draw]); // Dependencies for useCallback

    const pausedRef = useRef(false);
    useEffect(() => { pausedRef.current = isPaused; }, [isPaused]);

    // Turns are ignored while paused (none can be queued behind the menu) and can't reverse.
    const steer = useCallback((x: number, y: number) => {
        const state = gameState.current;
        if (pausedRef.current) return;
        if ((x && state.direction.x !== 0) || (y && state.direction.y !== 0)) return;
        if (x || y) state.nextDirection = { x, y };
    }, []);

    const pausedRef = useRef(false);
    useEffect(() => { pausedRef.current = isPaused; }, [isPaused]);

    // Turns are ignored while paused (none can be queued behind the menu) and can't reverse.
    const steer = useCallback((x: number, y: number) => {
        const state = gameState.current;
        if (pausedRef.current) return;
        if ((x && state.direction.x !== 0) || (y && state.direction.y !== 0)) return;
        if (x || y) state.nextDirection = { x, y };
    }, []);

    const togglePause = useCallback(() => {
        setIsPaused(prev => {
            const newState = !prev;
            gameState.current.isRunning = !newState; // Game is running if not paused
            if (loopRef.current !== undefined) {
                cancelAnimationFrame(loopRef.current);
                loopRef.current = undefined;
            }
            if (newState === false && !gameOver) { // If resuming and game not over
                 gameState.current.lastUpdate = performance.now(); // Reset time to prevent large dt
                 loopRef.current = requestAnimationFrame(gameLoop);
            }
            return newState;
        });
    }, [gameOver, gameLoop]); // Depend on gameLoop and gameOver

    const handleRestart = useCallback(() => {
        setIsPaused(false);
        setScore(0);
        setGameOver(false);
        // Reset game state
        gameState.current.hasMoved = false;
        placeSnake();
        gameState.current.food = { x: 15, y: 15 };
        gameState.current.direction = { x: 1, y: 0 };
        gameState.current.nextDirection = { x: 1, y: 0 };
        gameState.current.lastUpdate = performance.now() + START_HOLD_MS;
        gameState.current.isRunning = true;
        gameState.current.soundSystem = new SimpleSoundSystem(); // Re-initialize sound system
        if (loopRef.current !== undefined) {
            cancelAnimationFrame(loopRef.current);
            loopRef.current = undefined;
        }
        loopRef.current = requestAnimationFrame(gameLoop); // Start new loop
    }, [gameLoop, placeSnake]); // Depend on gameLoop

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        // Set canvas size from container
        // Assigning a size wipes the canvas, so only do it when it changed: the board stays visible while paused.
        if (canvas.width !== canvas.clientWidth) canvas.width = canvas.clientWidth;
        if (canvas.height !== canvas.clientHeight) canvas.height = canvas.clientHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const state = gameState.current;
        // The board is however many whole tiles fit on screen.
        // Shrink the tiles on small screens so at least 16 always fit each way.
        state.gridSize = Math.max(1, Math.min(20, Math.floor(Math.min(canvas.width, canvas.height) / 16)));
        state.cols = Math.max(16, Math.floor(canvas.width / state.gridSize));
        state.rows = Math.max(16, Math.floor(canvas.height / state.gridSize));
        state.food = { x: Math.min(state.food.x, state.cols - 1), y: Math.min(state.food.y, state.rows - 1) };
        setHighScore(state.highScoreManager.getHighScore());
        if (!state.hasMoved) placeSnake();
        draw(ctx, canvas);

        // Input
        const up = () => steer(0, -1);
        const down = () => steer(0, 1);
        const left = () => steer(-1, 0);
        const right = () => steer(1, 0);
        keyboardManager.bindKeys({
            w: up,
            s: down,
            a: left,
            d: right,
            arrowup: up,
            arrowdown: down,
            arrowleft: left,
            arrowright: right,
        });

        // Initial call to start the game loop
        if (!gameOver) { // Ensure game doesn't start if already game over
            state.isRunning = true;
            state.lastUpdate = performance.now() + (state.hasMoved ? 0 : START_HOLD_MS);
            loopRef.current = requestAnimationFrame(gameLoop);
        }

        return () => {
            state.isRunning = false;
            keyboardManager.unbindAll();
            if (loopRef.current !== undefined) cancelAnimationFrame(loopRef.current); // Clean up animation frame
        };
    }, [gameOver, gameLoop, placeSnake, draw, steer]); // Depend on gameOver and gameLoop

    return (
        <GameContainer>
            <GameControls
                onPause={togglePause}
                onRestart={handleRestart}
                paused={isPaused}
            />
            <VirtualJoystick onMove={(x: number, y: number) => {
                if (Math.abs(x) > Math.abs(y)) steer(Math.sign(x), 0);
                else steer(0, Math.sign(y));
            }} />
            <Canvas ref={canvasRef} />
            <UIOverlay>
                <div>SCORE: {score}</div>
                <div>HI: {highScore}</div>
            </UIOverlay>

            {gameOver && (
                <GameOverScreen>
                    <h2>GAME OVER</h2>
                    <p>Final Score: {score}</p>
                    <Button onClick={handleRestart}>TRY AGAIN</Button>
                </GameOverScreen>
            )}
            {isPaused && !gameOver && (
                <GameOverScreen>
                    <h2>PAUSED</h2>
                    <Button onClick={togglePause}>RESUME</Button>
                </GameOverScreen>
            )}
        </GameContainer>
    );
};