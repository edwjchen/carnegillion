// The question pool. Each day the game picks seven of these.
//
//   prompt   what the player is asked
//   answers  every accepted answer:
//     text     how the answer is displayed
//     aliases  other spellings that count (optional)
//     pct      rarity: estimated percent of players who give this answer.
//              Lower is rarer and scores more (points = 100 - pct).
//
// Placeholder questions: replace with the real set.
window.QUESTIONS = [
  {
    prompt: 'Name a planet in our solar system.',
    answers: [
      { text: 'Earth', pct: 30 },
      { text: 'Mars', pct: 24 },
      { text: 'Jupiter', pct: 16 },
      { text: 'Saturn', pct: 12 },
      { text: 'Venus', pct: 8 },
      { text: 'Mercury', pct: 5 },
      { text: 'Neptune', pct: 3 },
      { text: 'Uranus', pct: 2 },
    ],
  },
  {
    prompt: 'Name a primary or secondary colour.',
    answers: [
      { text: 'Red', pct: 34 },
      { text: 'Blue', pct: 30 },
      { text: 'Green', pct: 14 },
      { text: 'Yellow', pct: 12 },
      { text: 'Purple', aliases: ['violet'], pct: 6 },
      { text: 'Orange', pct: 4 },
    ],
  },
  {
    prompt: 'Name a chess piece.',
    answers: [
      { text: 'Queen', pct: 28 },
      { text: 'King', pct: 26 },
      { text: 'Knight', aliases: ['horse'], pct: 20 },
      { text: 'Pawn', pct: 14 },
      { text: 'Rook', aliases: ['castle'], pct: 7 },
      { text: 'Bishop', pct: 5 },
    ],
  },
];
