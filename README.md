# Mazelets

**Turn any drawing into a printable maze.** For children's books, puzzle books or a rainy afternoon.

## Features

- Mazes with the shape of your drawing (its silhouette is found automatically) or painted by hand in the app, nine ready-made drawings, and classic page, square and round mazes.
- Square, hexagonal or triangular cells, 5 to 70 paths across, and from a few long dead ends to many short ones.
- Walls as plain lines, bricks, mountains, cracks or plants.
- Things to collect on the right way and monsters to avoid on the wrong ones.
- Characters at the start and the goal: emojis or your own pictures. Drag them around the maze to move them.
- PDF with the walls as lines, SVG, and PNG at 300 dpi, with the solution apart. A4, A5, Letter and 8.5 × 8.5 in.
- English, Español, Français, Deutsch and Português.

No backend and no accounts: pictures never leave the browser.

![Mazelets](public/og-image.png)

## How it works

1. The background is flooded from the border; what it cannot reach is the silhouette ([`src/lib/mask.ts`](src/lib/mask.ts)).
2. Cells that are at least half inside are kept, and their outer corners are pulled onto the outline ([`src/lib/grid.ts`](src/lib/grid.ts)).
3. A growing-tree algorithm carves a maze with exactly one route between any two cells, and the doors go where the route is long ([`src/lib/maze.ts`](src/lib/maze.ts)).
4. Walls are drawn in the chosen style ([`src/lib/walls.ts`](src/lib/walls.ts)).
5. The sheet is a list of lines, pictures and texts in millimetres, from which both SVG and PDF are made ([`src/lib/sheet.ts`](src/lib/sheet.ts)).

## Development

```bash
npm install
npm run dev
npm test
npm run build
```

## License

[MIT](LICENSE)
