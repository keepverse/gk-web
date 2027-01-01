/** Every word the client itself says. Names of skills, units and items come from the port. */
export const en = {
  'common.loading': 'Opening the book',
  'common.failed': 'The page is stuck: {why}',
  'common.retry': 'Try again',
  'common.back': 'Back to camp',
  'common.need': 'Needs {what}',
  'common.level': 'Level {n}',

  'title.game': 'Keepverse',
  'title.line': 'Take the next contract',
  'title.new': 'Begin a new tale',
  'title.continue': 'Open the tale of {name}',

  'creation.title': 'Who takes the contract?',
  'creation.begin': 'Sign the book',

  'camp.contracts': 'Read the contracts',
  'camp.hero': 'Look at your hero',
  'camp.tree': 'Look at the tree',

  'contracts.title': 'Three contracts',
  'contracts.take': 'Take this contract',
  'contracts.promise': 'Promised',

  'battle.round': 'Round {n} of {last}',
  'battle.order': 'Turn order',
  'battle.skills': 'Skills',
  'battle.field': 'Battlefield. Arrow keys choose a hex, Enter acts.',
  'battle.end': 'End turn',
  'battle.hold': 'Hold',
  'battle.holdHint': 'Act last this round',
  'battle.cooldown': 'Ready in {n}',
  'battle.falls': 'falls',
  'battle.bodies': '{n} fall',
  'battle.next': 'next round',
  'battle.won': 'The page is yours',
  'battle.lost': 'The ink runs dry',
  'battle.turnPage': 'Turn the page',
  'battle.retry': 'Back to camp',
  'battle.health': '{now} of {max} health',
  'battle.sound': 'Sound',
  'battle.speed': 'Speed {n}. Press to change',
  'battle.skip': 'Skip to my turn',
  'battle.hint.move': 'The gold edge is how far you can walk. Step closer.',
  'battle.hint.aim': 'Point at an enemy to see the blow. Press to strike.',
  'battle.hint.push': 'Your blow shoves. Fire burns them, stone stuns them.',
  'battle.hint.plan': 'Red dots show where they will go, and whom they will hit.',
  'battle.hint.end': 'Nothing left to do? End your turn.',
  'battle.hint.troop': 'Your troops act too. Two friends around one enemy hit harder.',

  'drop.title': 'Take one',
  'drop.take': 'Take it',
  'drop.xp': '{n} experience',
  'drop.level': 'You gained a level',

  'hero.skills': 'Skills',
  'hero.empty': 'empty',
  'hero.points': '{n} points to spend',

  'tree.title': 'The tree',
  'tree.points': '{n} nodes to open',
} as const;
export type Text = keyof typeof en;
